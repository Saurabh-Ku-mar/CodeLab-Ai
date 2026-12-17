import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeProjectProblems, validatePythonSyntax } from '../lib/diagnostics';
import {
  decodeHtmlEntities,
  encodeHtmlEntities,
  formatCode,
  formatPython,
} from '../lib/formatter';
import { LANGUAGE_REGISTRY } from '../lib/languages';
import { copyToClipboard } from '../lib/clipboard';
import { useIdeStore } from '../store/useIdeStore';

describe('Python IDE Diagnostics & Formatting', () => {
  it('accepts valid multi-line Python with docstrings and functions', () => {
    const code = `"""Module docstring."""\n\ndef greet(name: str) -> str:\n    message = f"Hello, {name}!"\n    return message\n\nprint(greet("CodeLab"))\n`;
    expect(validatePythonSyntax(code, 'main.py')).toHaveLength(0);
  });

  it('detects missing indented block after colon, unclosed delimiters, and mixed tabs/spaces', () => {
    const badBlock = `def compute(x):\nreturn x + 1\n`;
    const blockProblems = validatePythonSyntax(badBlock, 'app.py');
    expect(blockProblems.some((p) => p.rule === 'python-indentation')).toBe(true);

    const badDelim = `nums = [1, 2, (3 + 4)\nprint(nums)\n`;
    const delimProblems = validatePythonSyntax(badDelim, 'app.py');
    expect(delimProblems.some((p) => p.message.includes('unmatched') || p.message.includes('never closed'))).toBe(true);

    const mixedTabs = `def f():\n \treturn 1\n`;
    const tabProblems = validatePythonSyntax(mixedTabs, 'app.py');
    expect(tabProblems.some((p) => p.message.includes('TabError'))).toBe(true);
  });

  it('includes Python files in project-wide analyzeProjectProblems', () => {
    const issues = analyzeProjectProblems([
      {
        id: 'py1',
        name: 'broken.py',
        path: 'broken.py',
        language: 'python',
        updatedAt: Date.now(),
        content: 'print("unterminated)\n',
      },
    ]);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0].filePath).toBe('broken.py');
  });

  it('formats Python code while preserving string literals and normalizing tabs/commas', () => {
    const messy = `def add(a,b,  c):   \n\t# inline comment\n\tmsg = "a,b,c"\n\treturn a + b + c\n\n\n\nprint(add(1,2,3))   \n`;
    const formatted = formatPython(messy, 4);
    expect(formatted).toContain('def add(a, b, c):');
    expect(formatted).toContain('    msg = "a,b,c"');
    expect(formatted).not.toContain('\t');
    expect(formatted).not.toContain('\n\n\n\n');
    expect(LANGUAGE_REGISTRY.python.formattable).toBe(true);
    expect(formatCode('def x(a,b):\n\treturn a+b', 'python', 4)).toContain('def x(a, b):');
  });
});

describe('DevTools Bidirectional HTML Entities & Resilient Clipboard', () => {
  it('encodes and decodes named, decimal, and hex HTML entities accurately', () => {
    const plain = `<div class="hero" data-user='Alice & Bob'>5 > 3</div>`;
    const encoded = encodeHtmlEntities(plain);
    expect(encoded).toBe(
      '&lt;div class=&quot;hero&quot; data-user=&#39;Alice &amp; Bob&#39;&gt;5 &gt; 3&lt;/div&gt;'
    );
    expect(decodeHtmlEntities(encoded)).toBe(plain);
    expect(decodeHtmlEntities('A&#39;s &amp; B&#x21; &nbsp;')).toBe("A's & B! \u00a0");
  });

  it('fails gracefully when clipboard APIs are unavailable', async () => {
    const ok = await copyToClipboard('test snippet');
    expect(typeof ok).toBe('boolean');
  });
});

describe('IDE Execution History, Interactive Output & Python Package Store', () => {
  it('records execution history, images, stdin queue, and pending Python input prompts', () => {
    const store = useIdeStore.getState();
    store.clearExecutionHistory();
    store.recordExecution({
      projectId: 'proj_test',
      filePath: 'main.py',
      runtime: 'python',
      status: 'success',
      durationMs: 42,
      outputPreview: 'Hello from Pyodide',
    });

    store.setStdinQueue('Alice\n2026');
    store.setPendingInputPrompt({ runId: 'py_1', prompt: 'Name: ' });
    store.appendOutputImage({ dataUrl: 'data:image/png;base64,iVBOR', caption: 'Figure 1' });
    store.setInstalledPythonPackages([{ name: 'numpy', version: '2.1.0' }]);

    const updated = useIdeStore.getState();
    expect(updated.executionHistory).toHaveLength(1);
    expect(updated.executionHistory[0].filePath).toBe('main.py');
    expect(updated.executionHistory[0].durationMs).toBe(42);
    expect(updated.stdinQueue).toBe('Alice\n2026');
    expect(updated.pendingInputPrompt?.prompt).toBe('Name: ');
    expect(updated.outputImages).toHaveLength(1);
    expect(updated.installedPythonPackages[0].name).toBe('numpy');

    updated.clearOutput();
    expect(useIdeStore.getState().outputImages).toHaveLength(0);
    expect(useIdeStore.getState().pendingInputPrompt).toBeNull();
  });
});

describe('Production Deployment, AI Actions & Worker Contracts', () => {
  it('configures Vercel SPA and /api serverless routing cleanly without global COOP/COEP', () => {
    const vercelPath = path.resolve(process.cwd(), 'vercel.json');
    const raw = fs.readFileSync(vercelPath, 'utf-8');
    const cfg = JSON.parse(raw) as {
      outputDirectory: string;
      rewrites: Array<{ source: string; destination: string }>;
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };

    expect(cfg.outputDirectory).toBe('dist');
    expect(cfg.rewrites.some((r) => r.source === '/api/(.*)' && r.destination === '/api/[...path]')).toBe(true);
    expect(cfg.rewrites.some((r) => r.source === '/(.*)' && r.destination === '/index.html')).toBe(true);

    const allHeaderKeys = cfg.headers.flatMap((h) => h.headers.map((x) => x.key));
    expect(allHeaderKeys).not.toContain('Cross-Origin-Opener-Policy');
    expect(allHeaderKeys).not.toContain('Cross-Origin-Embedder-Policy');

    const handlerPath = path.resolve(process.cwd(), 'api/[...path].ts');
    expect(fs.existsSync(handlerPath)).toBe(true);
  });

  it('supports Python, Matplotlib, interactive input(), and micropip in Pyodide worker + new Gemini AI actions', () => {
    const workerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/workers/pyodide.worker.ts'), 'utf-8');
    expect(workerSrc).toContain('__codelab_sync_workspace__');
    expect(workerSrc).toContain('__codelab_flush_matplotlib__');
    expect(workerSrc).toContain('__codelab_async_input__');
    expect(workerSrc).toContain('micropip');

    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf-8');
    expect(serverSrc).toContain('gemini-4-hydrogen');
    expect(serverSrc).toContain("'generate-python'");
    expect(serverSrc).toContain("'debug-python'");
    expect(serverSrc).toContain("'convert'");
  });
});
