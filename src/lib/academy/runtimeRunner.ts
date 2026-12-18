import { transform } from 'sucrase';
import { bundleWebProject } from '../bundler';
import { getSandboxClientId } from '../sandboxClient';
import type { AcademyLanguageId, AcademyTestCase } from '../../types/academy';
import type { Project, ProjectFile } from '../../types/ide';

export interface AcademyRunResult {
  executed: boolean;
  languageId: AcademyLanguageId;
  runtimeLabel: string;
  stdout: string;
  stderr: string;
  previewSrcDoc?: string;
  durationMs: number;
  unavailableReason?: string;
  syntaxOnlyNotice?: string;
}

export interface AcademyTestCaseOutcome {
  id: string;
  label: string;
  passed: boolean;
  skippedRuntime: boolean;
  detail: string;
}

export function runJsWorkerOnce(
  code: string,
  fileName: string,
  isTypeScript: boolean,
  timeoutMs = 4500
): Promise<{ stdout: string; stderr: string; durationMs: number }> {
  const start = performance.now();
  let executable = code;
  if (isTypeScript) {
    try {
      executable = transform(code, { transforms: ['typescript'], filePath: fileName }).code;
    } catch (err: unknown) {
      return Promise.resolve({
        stdout: '',
        stderr: err instanceof Error ? err.message : 'TypeScript syntax error.',
        durationMs: Math.round(performance.now() - start),
      });
    }
  }

  if (typeof Worker === 'undefined') {
    return Promise.resolve({
      stdout: '',
      stderr: 'Web Worker execution is unavailable in this environment.',
      durationMs: Math.round(performance.now() - start),
    });
  }

  return new Promise((resolve) => {
    const runId = `ac_js_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const worker = new Worker(new URL('../../workers/js.worker.ts', import.meta.url), {
      type: 'module',
    });
    const logs: string[] = [];
    const errs: string[] = [];
    let settled = false;

    const finish = (duration?: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      resolve({
        stdout: logs.join('\n'),
        stderr: errs.join('\n'),
        durationMs: duration ?? Math.round(performance.now() - start),
      });
    };

    const timer = setTimeout(() => {
      errs.push(`Execution timed out after ${timeoutMs} ms.`);
      finish();
    }, timeoutMs);

    worker.onmessage = (e: MessageEvent) => {
      const data = e.data as {
        runId?: string;
        type?: string;
        level?: string;
        args?: string[];
        message?: string;
        durationMs?: number;
      };
      if (data.runId !== runId) return;
      if (data.type === 'log' && Array.isArray(data.args)) {
        if (data.level === 'error') {
          errs.push(data.args.join(' '));
        } else {
          logs.push(data.args.join(' '));
        }
      } else if (data.type === 'error') {
        errs.push(data.message || 'Runtime error');
        finish(data.durationMs);
      } else if (data.type === 'done') {
        finish(data.durationMs);
      }
    };

    worker.onerror = (err) => {
      errs.push(err.message || 'JavaScript worker error');
      finish();
    };

    worker.postMessage({ code: executable, runId });
  });
}

export function runPyodideOnce(
  code: string,
  fileName: string,
  stdin = '',
  timeoutMs = 28_000
): Promise<{ stdout: string; stderr: string; durationMs: number }> {
  const start = performance.now();
  if (typeof Worker === 'undefined') {
    return Promise.resolve({
      stdout: '',
      stderr: 'Pyodide Web Worker is unavailable in this environment.',
      durationMs: Math.round(performance.now() - start),
    });
  }

  const stdinLines = stdin
    ? stdin
        .replace(/\r\n/g, '\n')
        .split('\n')
        .filter((_, idx, arr) => idx < arr.length - 1 || arr[idx] !== '')
    : [];

  return new Promise((resolve) => {
    const runId = `ac_py_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const worker = new Worker(new URL('../../workers/pyodide.worker.ts', import.meta.url), {
      type: 'module',
    });
    const out: string[] = [];
    const errOut: string[] = [];
    let settled = false;

    const finish = (duration?: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      resolve({
        stdout: out.join(''),
        stderr: errOut.join('\n'),
        durationMs: duration ?? Math.round(performance.now() - start),
      });
    };

    const timer = setTimeout(() => {
      errOut.push('Python execution timed out after 28 seconds.');
      finish();
    }, timeoutMs);

    worker.onmessage = (e: MessageEvent) => {
      const data = e.data as {
        runId?: string;
        type?: string;
        text?: string;
        message?: string;
        durationMs?: number;
      };
      if (data.runId !== runId) return;
      if (data.type === 'stdout' && data.text !== undefined) {
        out.push(data.text);
      } else if (data.type === 'stderr' && data.text !== undefined) {
        errOut.push(data.text);
      } else if (data.type === 'input-request') {
        worker.postMessage({ type: 'input_response', runId, value: '' });
      } else if (data.type === 'error') {
        errOut.push(data.message || 'Python runtime error');
        finish(data.durationMs);
      } else if (data.type === 'done') {
        finish(data.durationMs);
      }
    };

    worker.onerror = (err) => {
      errOut.push(
        err.message ||
          'Pyodide worker failed to load. Check internet connection for Pyodide WebAssembly.'
      );
      finish();
    };

    worker.postMessage({
      type: 'run',
      code,
      runId,
      fileName,
      files: [{ path: fileName, content: code }],
      stdinLines,
    });
  });
}

export function buildWebPreviewDoc(
  languageId: 'html' | 'css',
  code: string,
  fileName: string
): { srcDoc: string; errors: string[] } {
  const now = Date.now();
  const files: ProjectFile[] =
    languageId === 'html'
      ? [
          {
            id: 'ac_html',
            name: fileName,
            path: fileName,
            content: code,
            language: 'html',
            updatedAt: now,
          },
        ]
      : [
          {
            id: 'ac_html_shell',
            name: 'index.html',
            path: 'index.html',
            language: 'html',
            updatedAt: now,
            content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="./${fileName}" />
  </head>
  <body>
    <main class="box-card card highlight-card center-stage grid pricing bento">
      <div class="topbar navbar">
        <strong class="accent">CodeLab CSS Preview</strong>
        <div class="links"><a href="#preview">Preview</a></div>
      </div>
      <div class="cards-grid">
        <article class="tile plan featured badge">
          <h2>Styled Card</h2>
          <p>Edit CSS rules above to inspect layout, colors, spacing, and transitions live.</p>
          <span class="tag">CSS3</span>
          <button type="button" class="btn">Interactive Button</button>
        </article>
        <article class="tile plan">
          <h2>Second Card</h2>
          <p>Tests Flexbox, CSS Grid, and responsive card wrapping.</p>
        </article>
      </div>
    </main>
  </body>
</html>`,
          },
          {
            id: 'ac_css',
            name: fileName,
            path: fileName,
            content: code,
            language: 'css',
            updatedAt: now,
          },
        ];

  const virtualProject: Project = {
    id: 'academy_preview',
    name: 'Academy Preview',
    description: 'Academy live preview',
    templateId: 'academy',
    createdAt: now,
    updatedAt: now,
    files,
    folders: [],
    openTabs: [files[0].path],
    activeFilePath: files[0].path,
    entryHtmlPath: files[0].path,
    runtimeMode: 'web',
  };

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:3000';
  const nonce = `ac_${Math.random().toString(36).slice(2, 10)}`;
  const bundled = bundleWebProject(virtualProject, nonce, originUrl);
  return {
    srcDoc: bundled.srcDoc,
    errors: bundled.errors.map((e) => e.message),
  };
}

async function tryRunInLinuxSandbox(
  languageId: 'c' | 'cpp' | 'java' | 'php',
  code: string,
  fileName: string,
  stdin = ''
): Promise<AcademyRunResult> {
  const start = performance.now();
  const runtimeNames: Record<'c' | 'cpp' | 'java' | 'php', string> = {
    c: 'Isolated Linux Sandbox (GCC)',
    cpp: 'Isolated Linux Sandbox (G++)',
    java: 'Isolated Linux Sandbox (OpenJDK)',
    php: 'Isolated Linux Sandbox (PHP CLI)',
  };

  try {
    const statusRes = await fetch('/api/sandbox/status');
    if (!statusRes.ok) {
      throw new Error('Sandbox status endpoint unavailable.');
    }
    const status = (await statusRes.json()) as { configured?: boolean; reason?: string };
    if (!status.configured) {
      return {
        executed: false,
        languageId,
        runtimeLabel: runtimeNames[languageId],
        stdout: '',
        stderr: '',
        durationMs: Math.round(performance.now() - start),
        unavailableReason:
          status.reason ||
          `${languageId.toUpperCase()} compilation & execution requires an isolated server Linux sandbox (E2B_API_KEY not configured). Code editing, syntax highlighting, lessons, quizzes, structural checks, and the AI Tutor remain fully active.`,
      };
    }

    const clientId = getSandboxClientId();
    const safeFile =
      languageId === 'java'
        ? 'Main.java'
        : fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || `main.${languageId}`;

    const createRes = await fetch('/api/sandbox/sessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sandbox-client-id': clientId,
      },
      body: JSON.stringify({
        label: `academy-${languageId}`,
        files: [
          { path: safeFile, content: code },
          ...(stdin ? [{ path: '.academy_stdin.txt', content: stdin }] : []),
        ],
      }),
    });

    if (!createRes.ok) {
      const errBody = (await createRes.json().catch(() => ({}))) as { error?: string };
      return {
        executed: false,
        languageId,
        runtimeLabel: runtimeNames[languageId],
        stdout: '',
        stderr: errBody.error || 'Could not start isolated sandbox session.',
        durationMs: Math.round(performance.now() - start),
        unavailableReason: errBody.error || 'Sandbox session could not be started.',
      };
    }

    const session = (await createRes.json()) as { id: string; token: string };
    const stdinRedir = stdin ? ' < .academy_stdin.txt' : '';
    const cmdMap: Record<'c' | 'cpp' | 'java' | 'php', string> = {
      c: `gcc "${safeFile}" -o /tmp/academy_bin && /tmp/academy_bin${stdinRedir}`,
      cpp: `g++ -std=c++20 "${safeFile}" -o /tmp/academy_bin && /tmp/academy_bin${stdinRedir}`,
      java: `javac "${safeFile}" && java Main${stdinRedir}`,
      php: `php -f "${safeFile}"${stdinRedir}`,
    };

    try {
      const execRes = await fetch(`/api/sandbox/sessions/${session.id}/exec`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-sandbox-token': session.token,
          'x-sandbox-client-id': clientId,
        },
        body: JSON.stringify({ command: cmdMap[languageId] }),
      });

      const execData = (await execRes.json().catch(() => ({}))) as {
        stdout?: string;
        stderr?: string;
        error?: string;
      };

      return {
        executed: execRes.ok,
        languageId,
        runtimeLabel: runtimeNames[languageId],
        stdout: execData.stdout || '',
        stderr: execData.stderr || execData.error || '',
        durationMs: Math.round(performance.now() - start),
      };
    } finally {
      void fetch(`/api/sandbox/sessions/${session.id}`, {
        method: 'DELETE',
        headers: {
          'x-sandbox-token': session.token,
          'x-sandbox-client-id': clientId,
        },
      }).catch(() => undefined);
    }
  } catch {
    return {
      executed: false,
      languageId,
      runtimeLabel: runtimeNames[languageId],
      stdout: '',
      stderr: '',
      durationMs: Math.round(performance.now() - start),
      unavailableReason: `${languageId.toUpperCase()} execution requires an isolated Linux sandbox (E2B_API_KEY). Syntax editing, lessons, quizzes, and AI Tutor work locally.`,
    };
  }
}

export async function runAcademyCode(
  languageId: AcademyLanguageId,
  code: string,
  fileName: string,
  stdin = ''
): Promise<AcademyRunResult> {
  if (languageId === 'python') {
    const res = await runPyodideOnce(code, fileName, stdin);
    return {
      executed: true,
      languageId,
      runtimeLabel: 'Browser Python 3 (Pyodide)',
      stdout: res.stdout,
      stderr: res.stderr,
      durationMs: res.durationMs,
    };
  }

  if (languageId === 'javascript' || languageId === 'typescript') {
    const res = await runJsWorkerOnce(code, fileName, languageId === 'typescript');
    return {
      executed: true,
      languageId,
      runtimeLabel:
        languageId === 'typescript'
          ? 'Browser TypeScript (Sucrase + Worker)'
          : 'Browser Web Worker (ES2022)',
      stdout: res.stdout,
      stderr: res.stderr,
      durationMs: res.durationMs,
    };
  }

  if (languageId === 'html' || languageId === 'css') {
    const start = performance.now();
    const { srcDoc, errors } = buildWebPreviewDoc(languageId, code, fileName);
    return {
      executed: true,
      languageId,
      runtimeLabel: languageId === 'html' ? 'Sandboxed HTML5 Preview' : 'Sandboxed CSS3 Preview',
      stdout: errors.length === 0 ? 'Preview rendered cleanly inside sandboxed iframe.' : '',
      stderr: errors.join('\n'),
      previewSrcDoc: srcDoc,
      durationMs: Math.round(performance.now() - start),
    };
  }

  return tryRunInLinuxSandbox(languageId, code, fileName, stdin);
}

export function evaluateAcademyTestCases(
  code: string,
  runResult: AcademyRunResult,
  testCases: AcademyTestCase[]
): AcademyTestCaseOutcome[] {
  const normalizedOut = runResult.stdout.replace(/\r\n/g, '\n').trim();

  return testCases.map((tc) => {
    if (tc.expectedCodePattern) {
      const re = new RegExp(tc.expectedCodePattern, 'i');
      const matched = re.test(code);
      return {
        id: tc.id,
        label: tc.label,
        passed: matched,
        skippedRuntime: false,
        detail: matched ? 'Code pattern verified.' : `Expected pattern not found: ${tc.description}`,
      };
    }

    if (!runResult.executed && runResult.unavailableReason) {
      return {
        id: tc.id,
        label: tc.label,
        passed: false,
        skippedRuntime: true,
        detail: 'Runtime output test skipped because isolated server sandbox (E2B_API_KEY) is not configured.',
      };
    }

    if (runResult.stderr) {
      return {
        id: tc.id,
        label: tc.label,
        passed: false,
        skippedRuntime: false,
        detail: `Program reported error: ${runResult.stderr.slice(0, 140)}`,
      };
    }

    if (tc.expectedOutputExact !== undefined) {
      const exactMatch = normalizedOut === tc.expectedOutputExact.replace(/\r\n/g, '\n').trim();
      return {
        id: tc.id,
        label: tc.label,
        passed: exactMatch,
        skippedRuntime: false,
        detail: exactMatch
          ? 'Exact output matched!'
          : `Expected "${tc.expectedOutputExact}", got "${normalizedOut || '(empty)'}"`,
      };
    }

    if (tc.expectedOutputContains && tc.expectedOutputContains.length > 0) {
      const allFound = tc.expectedOutputContains.every((part) => normalizedOut.includes(part));
      return {
        id: tc.id,
        label: tc.label,
        passed: allFound,
        skippedRuntime: false,
        detail: allFound
          ? 'Expected output matched!'
          : `Output missing expected text (${tc.expectedOutputContains.join(', ')})`,
      };
    }

    return {
      id: tc.id,
      label: tc.label,
      passed: true,
      skippedRuntime: false,
      detail: 'Completed without errors.',
    };
  });
}
