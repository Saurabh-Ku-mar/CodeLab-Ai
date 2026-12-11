// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  detectImageExtensionFromBuffer,
  ProjectTemplatesRepository,
  validateSafeExternalOrLocalAssetUrl,
} from '../lib/projectTemplatesRepo';

describe('ProjectTemplatesRepository & Admin Security', () => {
  let tmpDir: string;
  let repo: ProjectTemplatesRepository;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codelab-repo-test-'));
    repo = new ProjectTemplatesRepository(tmpDir);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('handles first-run admin setup, locks second claim, and verifies/revokes HMAC tokens', () => {
    const initial = repo.getAdminConfigStatus();
    expect(initial.needsSetup).toBe(true);
    expect(initial.configured).toBe(false);

    expect(() => repo.setupFirstRunAdmin('short')).toThrow();
    repo.setupFirstRunAdmin('SuperSecretAdminPass#2026', 'Saurabh Admin');

    const after = repo.getAdminConfigStatus();
    expect(after.needsSetup).toBe(false);
    expect(after.configured).toBe(true);

    // Second setup attempt must be blocked
    expect(() => repo.setupFirstRunAdmin('AnotherPass#2026')).toThrow();

    expect(repo.verifyAdminPassword('wrong-pass').ok).toBe(false);
    const verified = repo.verifyAdminPassword('SuperSecretAdminPass#2026');
    expect(verified.ok).toBe(true);
    expect(verified.label).toBe('Saurabh Admin');

    const token = repo.issueSessionToken(verified.label);
    const payload = repo.verifySessionToken(token);
    expect(payload?.role).toBe('admin');
    expect(payload?.sub).toBe('Saurabh Admin');

    // Tampered token must fail
    const tampered = `${token.slice(0, -3)}xxx`;
    expect(repo.verifySessionToken(tampered)).toBeNull();

    // Revoked token must fail
    repo.revokeSessionToken(token);
    expect(repo.verifySessionToken(token)).toBeNull();
  });

  it('enforces draft isolation and full CRUD, duplicate, search, filter, sort, and pagination', async () => {
    const draft = await repo.createProject(
      {
        title: 'Secret Draft Widget',
        slug: 'secret-draft-widget',
        description: 'Unpublished prototype widget.',
        fullDescription: 'Detailed draft notes.',
        category: 'UI Components',
        technologies: ['HTML', 'CSS'],
        tags: ['card', 'glass'],
        thumbnailUrl: '',
        htmlCode: '<div class="card">Draft</div>',
        cssCode: '.card { color: cyan; }',
        jsCode: '',
        demoUrl: '',
        status: 'draft',
        featured: false,
      },
      'Admin'
    );

    const pub1 = await repo.createProject(
      {
        title: 'Neon Pricing Matrix',
        slug: 'neon-pricing-matrix',
        description: 'Interactive responsive pricing table with toggle.',
        fullDescription: 'Built with clean CSS Grid and vanilla JS.',
        category: 'Landing Pages',
        technologies: ['HTML', 'CSS', 'JavaScript'],
        tags: ['pricing', 'saas'],
        thumbnailUrl: 'https://example.com/pricing.png',
        htmlCode: '<section>Pricing</section>',
        cssCode: 'section { padding: 24px; }',
        jsCode: 'console.log("pricing");',
        demoUrl: 'https://example.com/demo',
        status: 'published',
        featured: true,
      },
      'Admin'
    );

    const pub2 = await repo.createProject(
      {
        title: 'Canvas Particle Grid',
        slug: 'canvas-particle-grid',
        description: 'Interactive HTML5 canvas particle animation.',
        fullDescription: '',
        category: 'Animations',
        technologies: ['HTML', 'JavaScript'],
        tags: ['canvas'],
        thumbnailUrl: '',
        htmlCode: '<canvas id="c"></canvas>',
        cssCode: '',
        jsCode: 'const ctx = document.getElementById("c");',
        demoUrl: '',
        status: 'published',
        featured: false,
      },
      'Admin'
    );

    // Public query excludes drafts
    const publicList = await repo.queryProjects({}, false);
    expect(publicList.total).toBe(2);
    expect(publicList.items.some((i) => i.slug === 'secret-draft-widget')).toBe(false);
    expect(publicList.hasPopularityData).toBe(false);

    // Public slug fetch rejects draft
    expect(await repo.getProjectBySlug(draft.slug, false)).toBeNull();
    // Admin slug fetch includes draft
    expect((await repo.getProjectBySlug(draft.slug, true))?.id).toBe(draft.id);

    // Admin query includes drafts and status filters
    const adminAll = await repo.queryProjects({ status: 'all' }, true);
    expect(adminAll.total).toBe(3);

    // Search + category + technology filters
    const filtered = await repo.queryProjects({ q: 'canvas', category: 'Animations' }, false);
    expect(filtered.total).toBe(1);
    expect(filtered.items[0].slug).toBe(pub2.slug);

    // Pagination
    const paged = await repo.queryProjects({ page: 2, limit: 1 }, false);
    expect(paged.items).toHaveLength(1);
    expect(paged.totalPages).toBe(2);

    // Popularity tracking enables hasPopularityData and popular sorting
    await repo.trackMetric(pub2.slug, 'copy');
    const popList = await repo.queryProjects({ sort: 'popular' }, false);
    expect(popList.hasPopularityData).toBe(true);
    expect(popList.items[0].slug).toBe(pub2.slug);
    expect(popList.items[0].copiesCount).toBe(1);

    // Publish draft via updateProject
    const publishedDraft = await repo.updateProject(draft.id, {
      title: draft.title,
      slug: draft.slug,
      description: draft.description,
      fullDescription: draft.fullDescription,
      category: draft.category,
      technologies: draft.technologies,
      tags: draft.tags,
      thumbnailUrl: '',
      htmlCode: draft.htmlCode,
      cssCode: draft.cssCode,
      jsCode: draft.jsCode,
      demoUrl: '',
      status: 'published',
      featured: false,
    });
    expect(publishedDraft.status).toBe('published');
    expect(publishedDraft.publishedAt).toBeTruthy();

    // Duplicate creates draft copy with unique slug
    const dup = await repo.duplicateProject(pub1.id);
    expect(dup.status).toBe('draft');
    expect(dup.slug).toBe('neon-pricing-matrix-copy');

    // Delete removes project
    await repo.deleteProject(dup.id);
    expect(await repo.getProjectBySlug(dup.slug, true)).toBeNull();
  });

  it('validates screenshot magic bytes and rejects disguised or unsafe URLs', async () => {
    // Valid 1x1 PNG
    const validPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const saved = await repo.saveScreenshot(`data:image/png;base64,${validPngBase64}`);
    expect(saved.url).toMatch(/^\/uploads\/screenshots\/shot_.*\.png$/);
    expect(saved.bytes).toBeGreaterThan(20);

    // Verify stored on disk under uploadsDir
    const savedFileName = path.basename(saved.url);
    expect(fs.existsSync(path.join(repo.getUploadsDir(), savedFileName))).toBe(true);

    // Fake PNG containing HTML/script payload must be rejected
    const fakeHtmlBase64 = Buffer.from('<script>alert(1)</script>').toString('base64');
    await expect(repo.saveScreenshot(`data:image/png;base64,${fakeHtmlBase64}`)).rejects.toThrow();

    // Magic-byte detector check
    expect(detectImageExtensionFromBuffer(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('jpg');
    expect(detectImageExtensionFromBuffer(Buffer.from('RIFF1234WEBP'))).toBe('webp');
    expect(detectImageExtensionFromBuffer(Buffer.from('<html>notimg'))).toBeNull();

    // Unsafe URLs rejected
    expect(() => validateSafeExternalOrLocalAssetUrl('javascript:alert(1)', false)).toThrow();
    expect(() => validateSafeExternalOrLocalAssetUrl('/uploads/screenshots/../../secret.png', true)).toThrow();
    expect(validateSafeExternalOrLocalAssetUrl('/uploads/screenshots/shot_123.png', true)).toBe(
      '/uploads/screenshots/shot_123.png'
    );
  });
});
