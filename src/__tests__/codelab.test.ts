import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { bundleWebProject, compileBasicScss, resolveVirtualPath } from '../lib/bundler';
import { analyzeProjectProblems, validateCss, validateHtml, validateJson } from '../lib/diagnostics';
import { formatCode, minifyCode } from '../lib/formatter';
import { detectLanguageFromPath, LANGUAGE_REGISTRY } from '../lib/languages';
import { instantiateProjectFromTemplate, PROJECT_TEMPLATES } from '../lib/templates';
import { exportProjectToZip, importProjectFromZip, sanitizeZipEntryPath } from '../lib/zip';
import { KEYBOARD_SHORTCUTS, SHORTCUT_CATEGORIES } from '../lib/shortcuts';
import { useIdeStore } from '../store/useIdeStore';
import {
  DEFAULT_VISUAL_THEME,
  createDefaultVisualDocument,
  parseProjectToVisualDocument,
  serializeVisualDocumentToFiles,
} from '../lib/visualModel';
import {
  generateRobotsTxt,
  generateSitemapXml,
  scanProjectAccessibility,
  scanProjectPerformance,
  scanProjectSecurity,
  scanProjectSeo,
} from '../lib/quality/scanner';
import { isSecretServiceRoleKey, isValidSupabaseUrl } from '../lib/supabase/client';
import type { Project } from '../types/ide';

describe('Language Registry & Detection', () => {
  it('detects all supported language extensions accurately', () => {
    expect(detectLanguageFromPath('index.html')).toBe('html');
    expect(detectLanguageFromPath('styles.scss')).toBe('scss');
    expect(detectLanguageFromPath('src/App.tsx')).toBe('tsx');
    expect(detectLanguageFromPath('main.py')).toBe('python');
    expect(detectLanguageFromPath('main.rs')).toBe('rust');
    expect(detectLanguageFromPath('query.sql')).toBe('sql');
    expect(detectLanguageFromPath('script.sh')).toBe('bash');
  });

  it('honestly marks unbundled compilers as non-executable', () => {
    expect(LANGUAGE_REGISTRY.html.executable).toBe(true);
    expect(LANGUAGE_REGISTRY.python.executable).toBe(true);
    expect(LANGUAGE_REGISTRY.c.executable).toBe(false);
    expect(LANGUAGE_REGISTRY.java.executable).toBe(false);
    expect(LANGUAGE_REGISTRY.bash.executable).toBe(false);
  });
});

describe('Starter Templates', () => {
  it('includes all 15 functional starter templates (11 original + 4 full-stack)', () => {
    expect(PROJECT_TEMPLATES.length).toBe(15);
    for (const tpl of PROJECT_TEMPLATES) {
      const proj = instantiateProjectFromTemplate(tpl);
      expect(proj.files.length).toBeGreaterThan(0);
      expect(proj.activeFilePath).toBeTruthy();
      expect(proj.files.some((f) => f.path === proj.activeFilePath)).toBe(true);
    }
  });
});

describe('Diagnostics Engine (HTML / CSS / JSON / TS)', () => {
  it('detects unclosed HTML tags, duplicate IDs, and missing img alt', () => {
    const issues = validateHtml('<div id="a"><img src="x.png"><span id="a">hi</div>', 'test.html');
    expect(issues.some((i) => i.rule === 'html-img-alt')).toBe(true);
    expect(issues.some((i) => i.rule === 'html-unique-id')).toBe(true);
    expect(issues.some((i) => i.rule === 'html-tag-balance')).toBe(true);
  });

  it('detects unclosed CSS braces and empty rulesets', () => {
    const issues = validateCss('.a { } .b { color: red;', 'styles.css');
    expect(issues.some((i) => i.rule === 'css-no-empty-rules')).toBe(true);
    expect(issues.some((i) => i.rule === 'css-brace-balance')).toBe(true);
  });

  it('detects invalid JSON syntax', () => {
    const issues = validateJson('{"a": 1,}', 'bad.json');
    expect(issues.length).toBe(1);
    expect(issues[0].severity).toBe('error');
  });

  it('reports clean diagnostics on blank-html template', () => {
    const proj = instantiateProjectFromTemplate(PROJECT_TEMPLATES[0]);
    const problems = analyzeProjectProblems(proj.files);
    expect(problems.filter((p) => p.severity === 'error')).toHaveLength(0);
  });
});

describe('Web Bundler & SCSS Compiler', () => {
  it('resolves relative virtual paths safely', () => {
    expect(resolveVirtualPath('src/components/Card.tsx', '../utils/math')).toBe('src/utils/math');
    expect(resolveVirtualPath('index.html', './styles.css')).toBe('styles.css');
  });

  it('compiles SCSS variables and nested selectors', () => {
    const css = compileBasicScss('$accent: #22d3ee;\n.card { color: $accent; .title { font-weight: bold; } }');
    expect(css).toContain('color: #22d3ee');
    expect(css).toContain('.card .title');
  });

  it('bundles multi-file React TSX project with CSP, importmap, and sandbox bridge', () => {
    const reactTpl = PROJECT_TEMPLATES.find((t) => t.id === 'react-app')!;
    const proj = instantiateProjectFromTemplate(reactTpl);
    const bundled = bundleWebProject(proj, 'test_nonce_123', 'http://localhost:3000');

    expect(bundled.errors).toHaveLength(0);
    expect(bundled.srcDoc).toContain('Content-Security-Policy');
    expect(bundled.srcDoc).toContain('type="importmap"');
    expect(bundled.srcDoc).toContain('@codelab/App.tsx');
    expect(bundled.srcDoc).toContain('http://localhost:3000/vendor/react.mjs');
    expect(bundled.srcDoc).toContain('test_nonce_123');
  });

  it('injects package.json dependencies into importmap via esm.sh while preserving local React vendor', () => {
    const reactTpl = PROJECT_TEMPLATES.find((t) => t.id === 'react-app')!;
    const proj = instantiateProjectFromTemplate(reactTpl);
    proj.files.push({
      id: 'pkg_json',
      name: 'package.json',
      path: 'package.json',
      language: 'json',
      content: JSON.stringify({
        name: 'demo',
        dependencies: {
          'lucide-react': '^0.546.0',
          zod: '^3.24.0',
        },
      }),
      updatedAt: Date.now(),
    });
    const bundled = bundleWebProject(proj, 'pkg_nonce', 'http://localhost:3000');
    expect(bundled.srcDoc).toContain('https://esm.sh/lucide-react@^0.546.0?external=react,react-dom');
    expect(bundled.srcDoc).toContain('https://esm.sh/zod@^3.24.0?external=react,react-dom');
    expect(bundled.srcDoc).toContain('"react": "http://localhost:3000/vendor/react.mjs"');
  });
});

describe('Formatter & Minifier', () => {
  it('formats and minifies JSON, CSS, and JS', () => {
    const formatted = formatCode('{"a":1,"b":2}', 'json', 2);
    expect(formatted).toContain('\n');
    expect(minifyCode(formatted, 'json')).toBe('{"a":1,"b":2}');
    expect(minifyCode('/* c */\n.x { color: red; }', 'css')).toBe('.x{color:red}');
  });
});

describe('ZIP Import/Export & Security Boundaries', () => {
  it('blocks path traversal and absolute paths in ZIP entries', () => {
    expect(sanitizeZipEntryPath('../etc/passwd')).toBeNull();
    expect(sanitizeZipEntryPath('foo/../../secret.txt')).toBeNull();
    expect(sanitizeZipEntryPath('/etc/shadow')).toBeNull();
    expect(sanitizeZipEntryPath('C:\\Windows\\system32')).toBeNull();
    expect(sanitizeZipEntryPath('__MACOSX/._index.html')).toBeNull();
    expect(sanitizeZipEntryPath('src/App.tsx')).toBe('src/App.tsx');
  });

  it('round-trips a project through ZIP export and import while rejecting binary entries', async () => {
    const proj = instantiateProjectFromTemplate(PROJECT_TEMPLATES[0], 'Zip Test');
    const zipBlob = await exportProjectToZip(proj);
    const buf = await zipBlob.arrayBuffer();

    const zip = await JSZip.loadAsync(buf);
    zip.file('binary.exe', new Uint8Array([0x4d, 0x5a, 0x00, 0x01, 0x00]));
    const withBinary = await zip.generateAsync({ type: 'uint8array' });

    const imported = await importProjectFromZip(withBinary, 'Safe Project');
    expect(imported.skipped.some((s) => s.includes('binary.exe'))).toBe(true);
    expect(imported.files.some((f) => f.path === 'index.html')).toBe(true);
    expect(imported.files.some((f) => f.path === 'binary.exe')).toBe(false);
  });
});

describe('IDE Store File Management', () => {
  it('creates, renames, duplicates, and deletes files inside active project', async () => {
    const store = useIdeStore.getState();
    await store.createProjectFromTemplate('blank-html', 'Store Spec');

    store.createFile('src/helper.ts', 'export const x = 1;');
    let proj = useIdeStore.getState().activeProject!;
    expect(proj.files.some((f) => f.path === 'src/helper.ts')).toBe(true);

    store.renameFileOrFolder('src/helper.ts', 'src/math.ts', false);
    proj = useIdeStore.getState().activeProject!;
    expect(proj.files.some((f) => f.path === 'src/math.ts')).toBe(true);
    expect(proj.files.some((f) => f.path === 'src/helper.ts')).toBe(false);

    store.duplicateFile('src/math.ts');
    proj = useIdeStore.getState().activeProject!;
    expect(proj.files.some((f) => f.path === 'src/math-copy.ts')).toBe(true);

    store.deleteFileOrFolder('src/math-copy.ts', false);
    proj = useIdeStore.getState().activeProject!;
    expect(proj.files.some((f) => f.path === 'src/math-copy.ts')).toBe(false);
  });
});

describe('Keyboard Shortcuts Registry', () => {
  it('covers all categories with unique IDs and non-empty key sequences', () => {
    const ids = new Set<string>();
    for (const cat of SHORTCUT_CATEGORIES) {
      expect(KEYBOARD_SHORTCUTS.some((s) => s.category === cat)).toBe(true);
    }
    for (const item of KEYBOARD_SHORTCUTS) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
      expect(item.keys.length).toBeGreaterThan(0);
      expect(item.action.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('Bidirectional Visual Builder Model', () => {
  it('serializes VisualDocument to HTML/CSS and parses it back cleanly', () => {
    const doc = createDefaultVisualDocument();
    doc.theme = { ...DEFAULT_VISUAL_THEME, accent: '#38BDF8', radius: 16 };
    doc.pages[0].title = 'CodeLab Launch';
    doc.pages[0].sections[1].heading = 'Build Faster With Visual Code';

    const generatedFiles = serializeVisualDocumentToFiles(doc);
    expect(generatedFiles.some((f) => f.path === 'styles.css')).toBe(true);
    expect(generatedFiles.some((f) => f.path === 'index.html')).toBe(true);

    const mockProject: Project = {
      id: 'vis_test',
      name: 'Visual Test',
      description: '',
      templateId: 'blank-html',
      runtimeMode: 'web',
      folders: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      activeFilePath: 'index.html',
      openTabs: ['index.html', 'styles.css'],
      files: generatedFiles.map((gf, idx) => ({
        id: `vf_${idx}`,
        name: gf.path,
        path: gf.path,
        language: gf.path.endsWith('.css') ? 'css' : 'html',
        content: gf.content,
        updatedAt: Date.now(),
      })),
    };

    const parsed = parseProjectToVisualDocument(mockProject);
    expect(parsed.theme.accent).toBe('#38BDF8');
    expect(parsed.theme.radius).toBe(16);
    expect(parsed.pages[0].title).toBe('CodeLab Launch');
    expect(parsed.pages[0].sections[1].heading).toBe('Build Faster With Visual Code');
  });
});

describe('Quality, SEO, Accessibility & Security Scanners', () => {
  it('audits SEO metadata, generates sitemap.xml & robots.txt, and flags secrets/XSS/WCAG issues', () => {
    const files = [
      {
        id: '1',
        name: 'index.html',
        path: 'index.html',
        language: 'html' as const,
        content: '<html><body><img src="hero.png"><script src="https://cdn.example.com/lib.js"></script></body></html>',
        updatedAt: Date.now(),
      },
      {
        id: '2',
        name: 'app.ts',
        path: 'app.ts',
        language: 'typescript' as const,
        content: 'const k = "sb_secret_abcd123456"; el.innerHTML = userInput;',
        updatedAt: Date.now(),
      },
    ];

    const seo = scanProjectSeo(files);
    expect(seo.findings.some((f) => f.id.startsWith('seo-title-'))).toBe(true);
    expect(seo.findings.some((f) => f.id.startsWith('seo-desc-'))).toBe(true);

    const sec = scanProjectSecurity(files);
    expect(sec.some((f) => f.title.includes('Possible exposed secret'))).toBe(true);
    expect(sec.some((f) => f.id.startsWith('sec-xss-'))).toBe(true);

    const a11y = scanProjectAccessibility(files);
    expect(a11y.some((f) => f.id.startsWith('a11y-lang-'))).toBe(true);
    expect(a11y.some((f) => f.id.startsWith('a11y-img-'))).toBe(true);

    const perf = scanProjectPerformance(files);
    expect(perf.blockingScripts).toBe(1);

    const sitemap = generateSitemapXml('https://codelab-ai-six.vercel.app/', files);
    expect(sitemap).toContain('<loc>https://codelab-ai-six.vercel.app/</loc>');
    const robots = generateRobotsTxt('https://codelab-ai-six.vercel.app');
    expect(robots).toContain('Sitemap: https://codelab-ai-six.vercel.app/sitemap.xml');
  });
});

describe('Supabase Client Security Guards', () => {
  it('validates HTTPS URLs and rejects sb_secret_ or service_role JWT keys', () => {
    expect(isValidSupabaseUrl('https://xyzcompany.supabase.co')).toBe(true);
    expect(isValidSupabaseUrl('javascript:alert(1)')).toBe(false);

    expect(isSecretServiceRoleKey('sb_secret_1234567890abcdef')).toBe(true);
    expect(isSecretServiceRoleKey('sb_publishable_1234567890abcdef')).toBe(false);

    const fakeServiceRoleJwt =
      'eyJhbGciOiJIUzI1NiJ9.' +
      btoa(JSON.stringify({ role: 'service_role' })) +
      '.signature';
    expect(isSecretServiceRoleKey(fakeServiceRoleJwt)).toBe(true);

    const fakeAnonJwt =
      'eyJhbGciOiJIUzI1NiJ9.' +
      btoa(JSON.stringify({ role: 'anon' })) +
      '.signature';
    expect(isSecretServiceRoleKey(fakeAnonJwt)).toBe(false);
  });
});

describe('Published Template Preview, Slug Helpers & ZIP Export', () => {
  it('validates and slugifies template slugs accurately', async () => {
    const { slugifyProjectTitle, isValidSlug } = await import('../types/templates');
    expect(slugifyProjectTitle('Neon Glass Pricing Cards!')).toBe('neon-glass-pricing-cards');
    expect(isValidSlug('neon-glass-pricing-cards')).toBe(true);
    expect(isValidSlug('../bad/slug')).toBe(false);
    expect(isValidSlug('a')).toBe(false);
  });

  it('builds isolated srcDoc with strict CSP, escaped closing tags, and ready/error bridge', async () => {
    const { buildStandaloneProjectSrcDoc, buildIsolatedNewTabShellHtml } = await import(
      '../lib/projectPreview'
    );
    const html = buildStandaloneProjectSrcDoc({
      title: 'Demo Card',
      htmlCode:
        '<link rel="stylesheet" href="./styles.css" /><div class="box">Hello</div><script src="./script.js"></script>',
      cssCode: '.box { color: cyan; } /* </style> */',
      jsCode: 'const tag = "</script>"; console.log(tag);',
      nonce: 'nonce_abc_999',
    });

    expect(html).toContain('Content-Security-Policy');
    expect(html).toContain("object-src 'none'; base-uri 'none'");
    expect(html).toContain('nonce_abc_999');
    expect(html).toContain('<style data-codelab-css>');
    expect(html).toContain('<script data-codelab-js>');
    expect(html).toContain('<\\/script>');
    expect(html).toContain('<\\/style>');
    expect(html).not.toContain('href="./styles.css"');
    expect(html).not.toContain('src="./script.js"');

    const newTabHtml = buildIsolatedNewTabShellHtml({
      title: 'Demo Card',
      htmlCode: '<button id="btn">Click</button>',
      cssCode: '.btn { color: red; }',
      jsCode: 'document.getElementById("btn").click();',
    });
    expect(newTabHtml).toContain('sandbox="allow-scripts allow-forms allow-modals"');
    expect(newTabHtml).not.toContain('allow-same-origin');
    expect(newTabHtml).toContain('noindex, nofollow');
  });

  it('exports template HTML, CSS, JS, and README into a downloadable ZIP', async () => {
    const { exportTemplateProjectZip } = await import('../lib/projectPreview');
    const blob = await exportTemplateProjectZip({
      title: 'Timer Utility',
      slug: 'timer-utility',
      description: 'Focus timer app',
      htmlCode: '<main>Timer</main>',
      cssCode: 'main { display: grid; }',
      jsCode: 'console.log("tick");',
    });

    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(zip.file('timer-utility/index.html')).toBeTruthy();
    expect(zip.file('timer-utility/styles.css')).toBeTruthy();
    expect(zip.file('timer-utility/script.js')).toBeTruthy();
    expect(zip.file('timer-utility/README.md')).toBeTruthy();
  });
});

