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
  it('includes all 11 required functional starter templates', () => {
    expect(PROJECT_TEMPLATES.length).toBe(11);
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
