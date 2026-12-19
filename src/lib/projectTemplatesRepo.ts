import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import {
  isValidSlug,
  slugifyProjectTitle,
  TEMPLATE_CATEGORIES,
  type PublishedProject,
  type PublishedProjectInput,
  type PublishedProjectSummary,
  type ProjectQueryOptions,
  type ProjectQueryResult,
} from '../types/templates.ts';

export type { ProjectQueryOptions, ProjectQueryResult };

export const MAX_SOURCE_CHARS = 500_000;
export const MAX_SCREENSHOT_BYTES = 3 * 1024 * 1024; // 3 MB

export const PublishedProjectInputSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters.').max(140),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine(isValidSlug, 'Slug must use lowercase letters, numbers, and hyphens only (2-120 chars).'),
  description: z.string().trim().min(4, 'Short description must be at least 4 characters.').max(360),
  fullDescription: z.string().max(12_000).default(''),
  category: z.string().trim().min(2).max(60).default(TEMPLATE_CATEGORIES[0]),
  technologies: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  thumbnailUrl: z.string().trim().max(1000).default(''),
  htmlCode: z.string().max(MAX_SOURCE_CHARS).default(''),
  cssCode: z.string().max(MAX_SOURCE_CHARS).default(''),
  jsCode: z.string().max(MAX_SOURCE_CHARS).default(''),
  demoUrl: z.string().trim().max(1000).default(''),
  status: z.enum(['draft', 'published']).default('draft'),
  featured: z.boolean().default(false),
  authorName: z.string().trim().max(80).optional(),
});

export function validateSafeExternalOrLocalAssetUrl(raw: string, allowRelativeUpload: boolean): string {
  const val = raw.trim();
  if (!val) return '';
  if (allowRelativeUpload && val.startsWith('/uploads/screenshots/')) {
    const filePart = val.slice('/uploads/screenshots/'.length);
    if (/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(filePart)) {
      return val;
    }
    throw new Error('Invalid local screenshot path.');
  }
  let parsed: URL;
  try {
    parsed = new URL(val);
  } catch {
    throw new Error('URL must be a valid https:// or http:// link.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// URLs are permitted.');
  }
  return parsed.toString();
}

export function detectImageExtensionFromBuffer(buf: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // WEBP: "RIFF" .... "WEBP"
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export function toProjectSummary(p: PublishedProject): PublishedProjectSummary {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    description: p.description,
    category: p.category,
    technologies: p.technologies,
    tags: p.tags,
    thumbnailUrl: p.thumbnailUrl,
    demoUrl: p.demoUrl,
    status: p.status,
    featured: p.featured,
    authorName: p.authorName,
    viewsCount: p.viewsCount,
    copiesCount: p.copiesCount,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    publishedAt: p.publishedAt,
    hasHtml: p.htmlCode.trim().length > 0,
    hasCss: p.cssCode.trim().length > 0,
    hasJs: p.jsCode.trim().length > 0,
  };
}



interface AdminCredentialRecord {
  salt: string;
  hash: string;
  claimedAt: string;
  adminLabel: string;
}

export interface AdminSessionPayload {
  sub: string;
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

function getServerSupabaseCredentials(): { url: string; serviceKey: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey || serviceKey.startsWith('MY_')) return null;
  return { url, serviceKey };
}

function mapRowToProject(row: Record<string, unknown>): PublishedProject {
  return {
    id: String(row.id),
    title: String(row.title || ''),
    slug: String(row.slug || ''),
    description: String(row.description || ''),
    fullDescription: String(row.full_description || ''),
    category: String(row.category || TEMPLATE_CATEGORIES[0]),
    technologies: Array.isArray(row.technologies) ? row.technologies.map(String) : [],
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    thumbnailUrl: String(row.thumbnail_url || ''),
    htmlCode: String(row.html_code || ''),
    cssCode: String(row.css_code || ''),
    jsCode: String(row.js_code || ''),
    demoUrl: String(row.demo_url || ''),
    status: row.status === 'published' ? 'published' : 'draft',
    featured: Boolean(row.featured),
    authorName: String(row.author_name || 'CodeLab Admin'),
    viewsCount: Number(row.views_count || 0),
    copiesCount: Number(row.copies_count || 0),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
    publishedAt: row.published_at ? String(row.published_at) : null,
  };
}

export class ProjectTemplatesRepository {
  private readonly dataDir: string;
  private readonly projectsFile: string;
  private readonly uploadsDir: string;
  private readonly adminAuthFile: string;
  private readonly sessionSecret: Buffer;
  private readonly revokedTokens = new Set<string>();
  private supabaseAdmin: SupabaseClient | null = null;

  constructor(
    baseDir = process.env.VERCEL === '1'
      ? path.join(os.tmpdir(), 'codelab-data')
      : path.resolve(process.cwd(), 'data')
  ) {
    this.dataDir = baseDir;
    this.projectsFile = path.join(this.dataDir, 'published-projects.json');
    this.uploadsDir = path.join(this.dataDir, 'uploads', 'screenshots');
    this.adminAuthFile = path.join(this.dataDir, 'admin-auth.json');

    const envSecret = process.env.SESSION_SECRET?.trim();
    this.sessionSecret = envSecret
      ? crypto.createHash('sha256').update(envSecret).digest()
      : crypto.randomBytes(32);

    const supa = getServerSupabaseCredentials();
    if (supa) {
      try {
        this.supabaseAdmin = createClient(supa.url, supa.serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
      } catch (err) {
        console.error(
          JSON.stringify({
            event: 'supabase_admin_init_failed',
            timestamp: new Date().toISOString(),
            errorType: err instanceof Error ? err.name : 'UnknownError',
          })
        );
        this.supabaseAdmin = null;
      }
    }
  }

  getStorageBackend(): 'supabase' | 'local-server' {
    return this.supabaseAdmin ? 'supabase' : 'local-server';
  }

  getUploadsDir(): string {
    fs.mkdirSync(this.uploadsDir, { recursive: true });
    return this.uploadsDir;
  }

  private ensureLocalFiles(): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.uploadsDir, { recursive: true });
    if (!fs.existsSync(this.projectsFile)) {
      fs.writeFileSync(this.projectsFile, '[]', 'utf8');
    }
  }

  private readLocalProjects(): PublishedProject[] {
    this.ensureLocalFiles();
    try {
      const raw = fs.readFileSync(this.projectsFile, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as PublishedProject[]) : [];
    } catch {
      return [];
    }
  }

  private writeLocalProjects(items: PublishedProject[]): void {
    this.ensureLocalFiles();
    const tmp = `${this.projectsFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(items, null, 2), 'utf8');
    fs.renameSync(tmp, this.projectsFile);
  }

  // --- Admin Auth & First-Run Setup ---
  private getEnvPasscode(): string | null {
    const raw = process.env.ADMIN_PASSCODE?.trim();
    if (!raw || raw.startsWith('MY_')) return null;
    return raw;
  }

  private getAllowedAdminEmails(): string[] {
    const raw = process.env.ADMIN_EMAILS?.trim() || '';
    return raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }

  private readClaimedAdmin(): AdminCredentialRecord | null {
    this.ensureLocalFiles();
    if (!fs.existsSync(this.adminAuthFile)) return null;
    try {
      const raw = fs.readFileSync(this.adminAuthFile, 'utf8');
      const parsed = JSON.parse(raw) as AdminCredentialRecord;
      if (parsed?.salt && parsed?.hash) return parsed;
      return null;
    } catch {
      return null;
    }
  }

  getAdminConfigStatus(): {
    configured: boolean;
    needsSetup: boolean;
    supabaseEnabled: boolean;
    storageBackend: 'supabase' | 'local-server';
  } {
    const hasEnvPass = Boolean(this.getEnvPasscode());
    const hasClaimed = Boolean(this.readClaimedAdmin());
    const hasSupabaseEmails = Boolean(this.supabaseAdmin && this.getAllowedAdminEmails().length > 0);
    const configured = hasEnvPass || hasClaimed || hasSupabaseEmails;
    return {
      configured,
      needsSetup: !hasEnvPass && !hasClaimed,
      supabaseEnabled: Boolean(this.supabaseAdmin),
      storageBackend: this.getStorageBackend(),
    };
  }

  setupFirstRunAdmin(password: string, adminLabel = 'CodeLab Admin'): void {
    if (this.getEnvPasscode()) {
      throw new Error('Admin passcode is already configured in server environment variables.');
    }
    if (this.readClaimedAdmin()) {
      throw new Error('Admin account has already been claimed on this server.');
    }
    if (password.length < 8 || password.length > 128) {
      throw new Error('Password must be between 8 and 128 characters.');
    }
    this.ensureLocalFiles();
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    const record: AdminCredentialRecord = {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
      adminLabel: adminLabel.trim().slice(0, 60) || 'CodeLab Admin',
    };
    const tmp = `${this.adminAuthFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.adminAuthFile);
  }

  verifyAdminPassword(candidate: string): { ok: boolean; label: string } {
    const envPass = this.getEnvPasscode();
    if (envPass) {
      const a = crypto.createHash('sha256').update(candidate).digest();
      const b = crypto.createHash('sha256').update(envPass).digest();
      return { ok: crypto.timingSafeEqual(a, b), label: 'Admin' };
    }

    const claimed = this.readClaimedAdmin();
    if (!claimed) return { ok: false, label: 'Admin' };
    const candidateBuf = crypto.scryptSync(candidate, claimed.salt, 64);
    const storedBuf = Buffer.from(claimed.hash, 'hex');
    if (candidateBuf.length !== storedBuf.length) return { ok: false, label: claimed.adminLabel };
    return {
      ok: crypto.timingSafeEqual(candidateBuf, storedBuf),
      label: claimed.adminLabel,
    };
  }

  async verifySupabaseAdminToken(accessToken: string): Promise<{ ok: boolean; label: string }> {
    if (!this.supabaseAdmin || !accessToken) return { ok: false, label: '' };
    const { data, error } = await this.supabaseAdmin.auth.getUser(accessToken);
    if (error || !data.user) return { ok: false, label: '' };

    const email = (data.user.email || '').toLowerCase();
    const allowedEmails = this.getAllowedAdminEmails();
    if (email && allowedEmails.includes(email)) {
      return { ok: true, label: data.user.email || 'Admin' };
    }

    const { data: profile } = await this.supabaseAdmin
      .from('profiles')
      .select('role, full_name')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profile?.role === 'admin') {
      return { ok: true, label: String(profile.full_name || email || 'Admin') };
    }
    return { ok: false, label: '' };
  }

  issueSessionToken(subject: string): string {
    const now = Math.floor(Date.now() / 1000);
    const payload: AdminSessionPayload = {
      sub: subject,
      role: 'admin',
      iat: now,
      exp: now + 12 * 3600,
      jti: crypto.randomBytes(12).toString('hex'),
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', this.sessionSecret).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  verifySessionToken(token: string | null): AdminSessionPayload | null {
    if (!token || !token.includes('.')) return null;
    const [encoded, sig] = token.split('.', 2);
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    try {
      const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminSessionPayload;
      if (payload.role !== 'admin' || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
        return null;
      }
      if (this.revokedTokens.has(payload.jti)) return null;
      return payload;
    } catch {
      return null;
    }
  }

  revokeSessionToken(token: string | null): void {
    const payload = this.verifySessionToken(token);
    if (payload) {
      this.revokedTokens.add(payload.jti);
    }
  }

  // --- Queries & Mutations ---
  private async listAllRaw(): Promise<PublishedProject[]> {
    if (this.supabaseAdmin) {
      const { data, error } = await this.supabaseAdmin
        .from('published_projects')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw new Error(`Database query failed: ${error.message}`);
      return (data ?? []).map((r) => mapRowToProject(r as Record<string, unknown>));
    }
    return this.readLocalProjects();
  }

  async queryProjects(options: ProjectQueryOptions, includeDrafts: boolean): Promise<ProjectQueryResult> {
    const all = await this.listAllRaw();
    const visibleBase = includeDrafts ? all : all.filter((p) => p.status === 'published');

    const categoriesSet = new Set<string>();
    const techSet = new Set<string>();
    let hasPopularityData = false;

    for (const p of visibleBase) {
      categoriesSet.add(p.category);
      for (const t of p.technologies) techSet.add(t);
      if (p.viewsCount > 0 || p.copiesCount > 0) hasPopularityData = true;
    }

    let filtered = visibleBase;
    if (includeDrafts && options.status && options.status !== 'all') {
      filtered = filtered.filter((p) => p.status === options.status);
    }
    if (options.category && options.category !== 'All') {
      const targetCat = options.category.toLowerCase();
      filtered = filtered.filter((p) => p.category.toLowerCase() === targetCat);
    }
    if (options.technology && options.technology !== 'All') {
      const targetTech = options.technology.toLowerCase();
      filtered = filtered.filter((p) => p.technologies.some((t) => t.toLowerCase() === targetTech));
    }
    if (options.q && options.q.trim()) {
      const q = options.q.trim().toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.technologies.some((t) => t.toLowerCase().includes(q)) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    const sort = options.sort || 'latest';
    filtered = [...filtered].sort((a, b) => {
      if (sort === 'oldest') {
        return (
          new Date(a.publishedAt || a.createdAt).getTime() -
          new Date(b.publishedAt || b.createdAt).getTime()
        );
      }
      if (sort === 'popular' && hasPopularityData) {
        const scoreB = b.viewsCount + b.copiesCount * 3;
        const scoreA = a.viewsCount + a.copiesCount * 3;
        if (scoreB !== scoreA) return scoreB - scoreA;
      }
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return (
        new Date(b.publishedAt || b.updatedAt).getTime() -
        new Date(a.publishedAt || a.updatedAt).getTime()
      );
    });

    const limit = Math.min(Math.max(options.limit || 12, 1), 60);
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(Math.max(options.page || 1, 1), totalPages);
    const start = (page - 1) * limit;

    return {
      items: filtered.slice(start, start + limit).map(toProjectSummary),
      total,
      page,
      limit,
      totalPages,
      categories: Array.from(categoriesSet).sort(),
      technologies: Array.from(techSet).sort(),
      hasPopularityData,
    };
  }

  async getProjectBySlug(slug: string, includeDrafts: boolean): Promise<PublishedProject | null> {
    if (!isValidSlug(slug)) return null;
    if (this.supabaseAdmin) {
      let query = this.supabaseAdmin.from('published_projects').select('*').eq('slug', slug);
      if (!includeDrafts) query = query.eq('status', 'published');
      const { data, error } = await query.maybeSingle();
      if (error) throw new Error(`Database error: ${error.message}`);
      return data ? mapRowToProject(data as Record<string, unknown>) : null;
    }

    const found = this.readLocalProjects().find(
      (p) => p.slug === slug && (includeDrafts || p.status === 'published')
    );
    return found ?? null;
  }

  async trackMetric(slug: string, metric: 'view' | 'copy'): Promise<void> {
    if (!isValidSlug(slug)) return;
    if (this.supabaseAdmin) {
      await this.supabaseAdmin.rpc('increment_published_project_metric', {
        p_slug: slug,
        p_metric: metric,
      });
      return;
    }
    const list = this.readLocalProjects();
    const idx = list.findIndex((p) => p.slug === slug && p.status === 'published');
    if (idx === -1) return;
    if (metric === 'view') list[idx].viewsCount += 1;
    if (metric === 'copy') list[idx].copiesCount += 1;
    this.writeLocalProjects(list);
  }

  private sanitizeProjectInput(raw: unknown): PublishedProjectInput {
    const parsed = PublishedProjectInputSchema.parse(raw);
    return {
      title: parsed.title,
      slug: parsed.slug,
      description: parsed.description,
      fullDescription: parsed.fullDescription,
      category: parsed.category,
      technologies: Array.from(new Set(parsed.technologies)),
      tags: Array.from(new Set(parsed.tags)),
      thumbnailUrl: validateSafeExternalOrLocalAssetUrl(parsed.thumbnailUrl, true),
      htmlCode: parsed.htmlCode,
      cssCode: parsed.cssCode,
      jsCode: parsed.jsCode,
      demoUrl: validateSafeExternalOrLocalAssetUrl(parsed.demoUrl, false),
      status: parsed.status,
      featured: parsed.featured,
      authorName: parsed.authorName || 'CodeLab Admin',
    };
  }

  async createProject(raw: unknown, authorLabel: string): Promise<PublishedProject> {
    const clean = this.sanitizeProjectInput(raw);
    const now = new Date().toISOString();
    const publishedAt = clean.status === 'published' ? now : null;

    if (this.supabaseAdmin) {
      const { data: existing } = await this.supabaseAdmin
        .from('published_projects')
        .select('id')
        .eq('slug', clean.slug)
        .maybeSingle();
      if (existing) throw new Error(`A project with slug "${clean.slug}" already exists.`);

      const { data, error } = await this.supabaseAdmin
        .from('published_projects')
        .insert({
          title: clean.title,
          slug: clean.slug,
          description: clean.description,
          full_description: clean.fullDescription,
          category: clean.category,
          technologies: clean.technologies,
          tags: clean.tags,
          thumbnail_url: clean.thumbnailUrl,
          html_code: clean.htmlCode,
          css_code: clean.cssCode,
          js_code: clean.jsCode,
          demo_url: clean.demoUrl,
          status: clean.status,
          featured: clean.featured,
          author_name: clean.authorName || authorLabel,
          published_at: publishedAt,
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return mapRowToProject(data as Record<string, unknown>);
    }

    const list = this.readLocalProjects();
    if (list.some((p) => p.slug === clean.slug)) {
      throw new Error(`A project with slug "${clean.slug}" already exists.`);
    }
    const created: PublishedProject = {
      id: crypto.randomUUID(),
      title: clean.title,
      slug: clean.slug,
      description: clean.description,
      fullDescription: clean.fullDescription,
      category: clean.category,
      technologies: clean.technologies,
      tags: clean.tags,
      thumbnailUrl: clean.thumbnailUrl,
      htmlCode: clean.htmlCode,
      cssCode: clean.cssCode,
      jsCode: clean.jsCode,
      demoUrl: clean.demoUrl,
      status: clean.status,
      featured: clean.featured,
      authorName: clean.authorName || authorLabel,
      viewsCount: 0,
      copiesCount: 0,
      createdAt: now,
      updatedAt: now,
      publishedAt,
    };
    list.unshift(created);
    this.writeLocalProjects(list);
    return created;
  }

  async updateProject(id: string, raw: unknown): Promise<PublishedProject> {
    const clean = this.sanitizeProjectInput(raw);
    const now = new Date().toISOString();

    if (this.supabaseAdmin) {
      const { data: current } = await this.supabaseAdmin
        .from('published_projects')
        .select('id, published_at, slug')
        .eq('id', id)
        .maybeSingle();
      if (!current) throw new Error('Project not found.');

      if (current.slug !== clean.slug) {
        const { data: dup } = await this.supabaseAdmin
          .from('published_projects')
          .select('id')
          .eq('slug', clean.slug)
          .maybeSingle();
        if (dup) throw new Error(`Slug "${clean.slug}" is already used by another project.`);
      }

      const nextPublishedAt =
        clean.status === 'published' ? current.published_at || now : current.published_at;

      const { data, error } = await this.supabaseAdmin
        .from('published_projects')
        .update({
          title: clean.title,
          slug: clean.slug,
          description: clean.description,
          full_description: clean.fullDescription,
          category: clean.category,
          technologies: clean.technologies,
          tags: clean.tags,
          thumbnail_url: clean.thumbnailUrl,
          html_code: clean.htmlCode,
          css_code: clean.cssCode,
          js_code: clean.jsCode,
          demo_url: clean.demoUrl,
          status: clean.status,
          featured: clean.featured,
          author_name: clean.authorName || 'CodeLab Admin',
          published_at: nextPublishedAt,
          updated_at: now,
        })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return mapRowToProject(data as Record<string, unknown>);
    }

    const list = this.readLocalProjects();
    const idx = list.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Project not found.');
    if (list.some((p, i) => i !== idx && p.slug === clean.slug)) {
      throw new Error(`Slug "${clean.slug}" is already used by another project.`);
    }

    const prev = list[idx];
    const updated: PublishedProject = {
      ...prev,
      title: clean.title,
      slug: clean.slug,
      description: clean.description,
      fullDescription: clean.fullDescription,
      category: clean.category,
      technologies: clean.technologies,
      tags: clean.tags,
      thumbnailUrl: clean.thumbnailUrl,
      htmlCode: clean.htmlCode,
      cssCode: clean.cssCode,
      jsCode: clean.jsCode,
      demoUrl: clean.demoUrl,
      status: clean.status,
      featured: clean.featured,
      authorName: clean.authorName || prev.authorName,
      updatedAt: now,
      publishedAt: clean.status === 'published' ? prev.publishedAt || now : prev.publishedAt,
    };
    list[idx] = updated;
    this.writeLocalProjects(list);
    return updated;
  }

  async duplicateProject(id: string): Promise<PublishedProject> {
    const all = await this.listAllRaw();
    const src = all.find((p) => p.id === id);
    if (!src) throw new Error('Source project not found.');

    const baseSlug = slugifyProjectTitle(`${src.slug}-copy`) || 'project-copy';
    let candidateSlug = baseSlug;
    let counter = 2;
    while (all.some((p) => p.slug === candidateSlug)) {
      candidateSlug = `${baseSlug}-${counter}`;
      counter += 1;
    }

    return this.createProject(
      {
        title: `${src.title} (Copy)`,
        slug: candidateSlug,
        description: src.description,
        fullDescription: src.fullDescription,
        category: src.category,
        technologies: src.technologies,
        tags: src.tags,
        thumbnailUrl: src.thumbnailUrl,
        htmlCode: src.htmlCode,
        cssCode: src.cssCode,
        jsCode: src.jsCode,
        demoUrl: src.demoUrl,
        status: 'draft',
        featured: false,
        authorName: src.authorName,
      },
      src.authorName
    );
  }

  async deleteProject(id: string): Promise<void> {
    if (this.supabaseAdmin) {
      const { error } = await this.supabaseAdmin.from('published_projects').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }
    const list = this.readLocalProjects();
    const filtered = list.filter((p) => p.id !== id);
    if (filtered.length === list.length) throw new Error('Project not found.');
    this.writeLocalProjects(filtered);
  }

  async saveScreenshot(base64DataUrlOrRaw: string): Promise<{ url: string; bytes: number }> {
    const cleaned = base64DataUrlOrRaw.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
    const buf = Buffer.from(cleaned, 'base64');
    if (buf.length === 0) throw new Error('Empty image payload.');
    if (buf.length > MAX_SCREENSHOT_BYTES) {
      throw new Error('Screenshot exceeds maximum allowed size of 3 MB.');
    }

    const ext = detectImageExtensionFromBuffer(buf);
    if (!ext) {
      throw new Error('Only PNG, JPEG, and WEBP image files are permitted.');
    }

    const fileName = `shot_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const mime = ext === 'png' ? 'image/png' : ext === 'jpg' ? 'image/jpeg' : 'image/webp';

    if (this.supabaseAdmin) {
      const { error } = await this.supabaseAdmin.storage
        .from('project-screenshots')
        .upload(fileName, buf, { contentType: mime, upsert: false });
      if (error) throw new Error(`Screenshot upload failed: ${error.message}`);
      const { data } = this.supabaseAdmin.storage.from('project-screenshots').getPublicUrl(fileName);
      return { url: data.publicUrl, bytes: buf.length };
    }

    const uploadsDir = this.getUploadsDir();
    const resolvedTarget = path.resolve(uploadsDir, fileName);
    if (!resolvedTarget.startsWith(uploadsDir + path.sep)) {
      throw new Error('Invalid upload target path.');
    }
    fs.writeFileSync(resolvedTarget, buf);
    return { url: `/uploads/screenshots/${fileName}`, bytes: buf.length };
  }
}
