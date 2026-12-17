import { transform } from 'sucrase';
import { useIdeStore } from '../../store/useIdeStore';
import type { ProjectFile, PythonPackageInfo } from '../../types/ide';

let activeJsWorker: Worker | null = null;
let activeJsTimeout: ReturnType<typeof setTimeout> | null = null;

let activePyWorker: Worker | null = null;
let activePyTimeout: ReturnType<typeof setTimeout> | null = null;
let activePyRunId: string | null = null;

function clearPyTimeout() {
  if (activePyTimeout) {
    clearTimeout(activePyTimeout);
    activePyTimeout = null;
  }
}

function getOrCreatePyWorker(): Worker {
  if (!activePyWorker) {
    activePyWorker = new Worker(new URL('../../workers/pyodide.worker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return activePyWorker;
}

export function stopAllWorkers(): void {
  if (activeJsTimeout) {
    clearTimeout(activeJsTimeout);
    activeJsTimeout = null;
  }
  if (activeJsWorker) {
    activeJsWorker.terminate();
    activeJsWorker = null;
  }
  clearPyTimeout();
  if (activePyWorker) {
    activePyWorker.terminate();
    activePyWorker = null;
  }
  activePyRunId = null;
  const store = useIdeStore.getState();
  store.setPendingInputPrompt(null);
  store.setIsRunning(false, 'Stopped');
  store.setPyodideProgress(null);
}

export function resetPythonSession(): void {
  clearPyTimeout();
  if (activePyWorker) {
    activePyWorker.terminate();
    activePyWorker = null;
  }
  activePyRunId = null;
  const store = useIdeStore.getState();
  store.setPendingInputPrompt(null);
  store.setPyodideProgress(null);
  store.setInstalledPythonPackages([]);
  store.setPythonSessionVars([]);
  store.setIsRunning(false, 'Python session reset');
  store.appendOutput({
    stream: 'info',
    text: 'Python WebAssembly session reset. Variables cleared — click Run to start a fresh interpreter.',
  });
}

export function submitPythonInput(value: string): void {
  if (!activePyWorker || !activePyRunId) return;
  const store = useIdeStore.getState();
  const prompt = store.pendingInputPrompt?.prompt || '';
  store.appendOutput({
    stream: 'info',
    text: `${prompt ? '' : '> '}${value}`,
  });
  store.setPendingInputPrompt(null);
  store.setIsRunning(true, 'Running Python script...');

  // Re-arm execution timeout once user answers input prompt
  const worker = activePyWorker;
  const runId = activePyRunId;
  clearPyTimeout();
  activePyTimeout = setTimeout(() => {
    if (activePyWorker === worker && activePyRunId === runId) {
      worker.terminate();
      activePyWorker = null;
      activePyRunId = null;
      store.setPendingInputPrompt(null);
      store.appendOutput({
        stream: 'error',
        text: 'Python execution timed out after 30 seconds and the worker was terminated.',
      });
      store.setPyodideProgress(null);
      store.setIsRunning(false, 'Timed out');
    }
  }, 30_000);

  activePyWorker.postMessage({
    type: 'input_response',
    runId: activePyRunId,
    value,
  });
}

export function runJsInWorker(code: string, isTypeScript: boolean, fileName: string): void {
  const store = useIdeStore.getState();
  const projectId = store.activeProject?.id || 'unknown';
  if (activeJsWorker) {
    activeJsWorker.terminate();
    activeJsWorker = null;
  }
  if (activeJsTimeout) {
    clearTimeout(activeJsTimeout);
  }

  let executableCode = code;
  if (isTypeScript) {
    try {
      executableCode = transform(code, { transforms: ['typescript'], filePath: fileName }).code;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'TypeScript compilation failed';
      store.appendConsole({ level: 'error', args: [msg], source: fileName });
      store.recordExecution({
        projectId,
        filePath: fileName,
        runtime: 'typescript',
        status: 'error',
        durationMs: 0,
        outputPreview: msg.slice(0, 140),
      });
      store.setBottomTab('console');
      store.setIsRunning(false, 'Error');
      return;
    }
  }

  const runId = `js_${Date.now()}`;
  const worker = new Worker(new URL('../../workers/js.worker.ts', import.meta.url), {
    type: 'module',
  });
  activeJsWorker = worker;
  store.setIsRunning(true, `Running ${fileName} in Web Worker...`);
  store.setBottomTab('console');
  const collectedLogs: string[] = [];

  activeJsTimeout = setTimeout(() => {
    if (activeJsWorker === worker) {
      worker.terminate();
      activeJsWorker = null;
      const timeoutMsg = 'Execution timed out after 5,000 ms (worker terminated).';
      store.appendConsole({
        level: 'error',
        args: [timeoutMsg],
        source: 'worker',
      });
      store.recordExecution({
        projectId,
        filePath: fileName,
        runtime: isTypeScript ? 'typescript' : 'javascript',
        status: 'timeout',
        durationMs: 5000,
        outputPreview: timeoutMsg,
      });
      store.setIsRunning(false, 'Timed out');
    }
  }, 5000);

  worker.onmessage = (e: MessageEvent) => {
    const data = e.data as {
      runId: string;
      type: string;
      level?: 'log' | 'info' | 'warn' | 'error' | 'result';
      args?: string[];
      message?: string;
      durationMs?: number;
    };
    if (data.runId !== runId) return;
    if (data.type === 'log' && data.args) {
      collectedLogs.push(data.args.join(' '));
      store.appendConsole({ level: data.level || 'log', args: data.args, source: fileName });
    } else if (data.type === 'error') {
      if (activeJsTimeout) clearTimeout(activeJsTimeout);
      const errMsg = data.message || 'Execution error';
      store.appendConsole({ level: 'error', args: [errMsg], source: fileName });
      store.recordExecution({
        projectId,
        filePath: fileName,
        runtime: isTypeScript ? 'typescript' : 'javascript',
        status: 'error',
        durationMs: data.durationMs ?? 0,
        outputPreview: errMsg.slice(0, 140),
      });
      store.setIsRunning(false, 'Error');
      worker.terminate();
      if (activeJsWorker === worker) activeJsWorker = null;
    } else if (data.type === 'done') {
      if (activeJsTimeout) clearTimeout(activeJsTimeout);
      store.appendConsole({
        level: 'system',
        args: [`Completed in ${data.durationMs ?? 0} ms`],
        source: 'worker',
      });
      store.recordExecution({
        projectId,
        filePath: fileName,
        runtime: isTypeScript ? 'typescript' : 'javascript',
        status: 'success',
        durationMs: data.durationMs ?? 0,
        outputPreview: collectedLogs.join('\n').slice(0, 160) || 'Completed with no console output',
      });
      store.setIsRunning(false, 'Ready');
      worker.terminate();
      if (activeJsWorker === worker) activeJsWorker = null;
    }
  };

  worker.onerror = (err) => {
    if (activeJsTimeout) clearTimeout(activeJsTimeout);
    store.appendConsole({ level: 'error', args: [err.message || 'Worker failure'], source: 'worker' });
    store.setIsRunning(false, 'Error');
  };

  worker.postMessage({ code: executableCode, runId });
}

export function runPythonInPyodide(
  code: string,
  fileName: string,
  projectFiles: ProjectFile[] = [],
  stdinRaw?: string
): void {
  const store = useIdeStore.getState();
  const projectId = store.activeProject?.id || 'unknown';
  store.setBottomTab('output');
  store.clearOutput();
  store.setPendingInputPrompt(null);
  store.setIsRunning(true, 'Loading Python runtime...');
  store.setPyodideProgress(10);

  const worker = getOrCreatePyWorker();
  const runId = `py_${Date.now()}`;
  activePyRunId = runId;

  const stdinSource = stdinRaw !== undefined ? stdinRaw : store.stdinQueue;
  const stdinLines = stdinSource
    ? stdinSource.replace(/\r\n/g, '\n').split('\n').filter((_, idx, arr) => idx < arr.length - 1 || arr[idx] !== '')
    : [];

  const collectedOutput: string[] = [];

  const armTimeout = () => {
    clearPyTimeout();
    activePyTimeout = setTimeout(() => {
      if (activePyWorker === worker && activePyRunId === runId) {
        worker.terminate();
        activePyWorker = null;
        activePyRunId = null;
        store.setPendingInputPrompt(null);
        const msg = 'Python execution timed out after 30 seconds and the worker was terminated.';
        store.appendOutput({ stream: 'error', text: msg });
        store.recordExecution({
          projectId,
          filePath: fileName,
          runtime: 'python',
          status: 'timeout',
          durationMs: 30_000,
          outputPreview: msg,
        });
        store.setPyodideProgress(null);
        store.setIsRunning(false, 'Timed out');
      }
    }, 30_000);
  };

  armTimeout();

  worker.onmessage = (e: MessageEvent) => {
    const data = e.data as {
      runId: string;
      type: string;
      percent?: number;
      message?: string;
      text?: string;
      prompt?: string;
      dataUrl?: string;
      caption?: string;
      durationMs?: number;
      packages?: PythonPackageInfo[];
      vars?: Array<{ name: string; typeName: string; preview: string }>;
    };
    if (data.runId !== runId) return;

    if (data.type === 'progress') {
      store.setPyodideProgress(data.percent ?? 50);
      store.setIsRunning(true, data.message || 'Loading Pyodide...');
    } else if (data.type === 'input-request') {
      // Pause timeout while waiting for human stdin
      clearPyTimeout();
      store.setPendingInputPrompt({ runId, prompt: data.prompt || 'input():' });
      store.setIsRunning(true, 'Waiting for Python input()...');
    } else if (data.type === 'stdout' && data.text !== undefined) {
      collectedOutput.push(data.text);
      store.appendOutput({ stream: 'stdout', text: data.text });
    } else if (data.type === 'stderr' && data.text !== undefined) {
      collectedOutput.push(data.text);
      store.appendOutput({ stream: 'stderr', text: data.text });
    } else if (data.type === 'image' && data.dataUrl) {
      store.appendOutputImage({ dataUrl: data.dataUrl, caption: data.caption });
    } else if (data.type === 'error') {
      clearPyTimeout();
      activePyRunId = null;
      store.setPendingInputPrompt(null);
      const errMsg = data.message || 'Python runtime error';
      store.appendOutput({ stream: 'error', text: errMsg });
      store.recordExecution({
        projectId,
        filePath: fileName,
        runtime: 'python',
        status: 'error',
        durationMs: data.durationMs ?? 0,
        outputPreview: errMsg.slice(0, 160),
      });
      store.setPyodideProgress(null);
      store.setIsRunning(false, 'Error');
    } else if (data.type === 'done') {
      clearPyTimeout();
      activePyRunId = null;
      store.setPendingInputPrompt(null);
      if (Array.isArray(data.vars)) {
        store.setPythonSessionVars(data.vars);
      }
      store.appendOutput({
        stream: 'info',
        text: `Process finished (${fileName}) in ${data.durationMs ?? 0} ms`,
      });
      store.recordExecution({
        projectId,
        filePath: fileName,
        runtime: 'python',
        status: 'success',
        durationMs: data.durationMs ?? 0,
        outputPreview: collectedOutput.join('\n').slice(0, 160) || 'Completed cleanly',
      });
      store.setPyodideProgress(null);
      store.setIsRunning(false, 'Ready');
    }
  };

  worker.onerror = (err) => {
    clearPyTimeout();
    activePyRunId = null;
    store.setPendingInputPrompt(null);
    store.appendOutput({
      stream: 'error',
      text: `Pyodide worker failed: ${err.message || 'Network or WebAssembly error. Check internet access for CDN Pyodide loading.'}`,
    });
    store.setPyodideProgress(null);
    store.setIsRunning(false, 'Error');
    worker.terminate();
    if (activePyWorker === worker) activePyWorker = null;
  };

  worker.postMessage({
    type: 'run',
    code,
    runId,
    fileName,
    files: projectFiles.map((f) => ({ path: f.path, content: f.content })),
    stdinLines,
  });
}

export function evalPythonReplInPyodide(code: string): void {
  const trimmed = code.trim();
  if (!trimmed) return;
  const store = useIdeStore.getState();
  store.setBottomTab('output');
  store.appendOutput({ stream: 'info', text: `>>> ${trimmed}` });
  store.setIsRunning(true, 'Evaluating Python expression...');

  const worker = getOrCreatePyWorker();
  const runId = `py_repl_${Date.now()}`;
  activePyRunId = runId;

  clearPyTimeout();
  activePyTimeout = setTimeout(() => {
    if (activePyWorker === worker && activePyRunId === runId) {
      worker.terminate();
      activePyWorker = null;
      activePyRunId = null;
      store.setPendingInputPrompt(null);
      store.appendOutput({
        stream: 'error',
        text: 'Python REPL evaluation timed out after 30 seconds.',
      });
      store.setPyodideProgress(null);
      store.setIsRunning(false, 'Timed out');
    }
  }, 30_000);

  worker.onmessage = (e: MessageEvent) => {
    const data = e.data as {
      runId: string;
      type: string;
      percent?: number;
      message?: string;
      text?: string;
      prompt?: string;
      dataUrl?: string;
      caption?: string;
      vars?: Array<{ name: string; typeName: string; preview: string }>;
    };
    if (data.runId !== runId) return;

    if (data.type === 'progress') {
      store.setPyodideProgress(data.percent ?? 50);
    } else if (data.type === 'input-request') {
      clearPyTimeout();
      store.setPendingInputPrompt({ runId, prompt: data.prompt || 'input():' });
    } else if (data.type === 'stdout' && data.text !== undefined) {
      store.appendOutput({ stream: 'stdout', text: data.text });
    } else if (data.type === 'stderr' && data.text !== undefined) {
      store.appendOutput({ stream: 'stderr', text: data.text });
    } else if (data.type === 'image' && data.dataUrl) {
      store.appendOutputImage({ dataUrl: data.dataUrl, caption: data.caption });
    } else if (data.type === 'error') {
      clearPyTimeout();
      activePyRunId = null;
      store.setPendingInputPrompt(null);
      store.appendOutput({ stream: 'error', text: data.message || 'Python error' });
      store.setPyodideProgress(null);
      store.setIsRunning(false, 'Error');
    } else if (data.type === 'done') {
      clearPyTimeout();
      activePyRunId = null;
      store.setPendingInputPrompt(null);
      if (Array.isArray(data.vars)) {
        store.setPythonSessionVars(data.vars);
      }
      store.setPyodideProgress(null);
      store.setIsRunning(false, 'Ready');
    }
  };

  worker.postMessage({
    type: 'eval_repl',
    runId,
    code: trimmed,
    stdinLines: [],
  });
}

export function installPythonPackages(packages: string[]): Promise<PythonPackageInfo[]> {
  const store = useIdeStore.getState();
  const worker = getOrCreatePyWorker();
  const runId = `py_pkg_${Date.now()}`;

  store.setPythonPkgStatus({
    installing: true,
    progress: 10,
    message: `Preparing to install ${packages.join(', ')}...`,
    error: null,
  });

  return new Promise((resolve, reject) => {
    const prevHandler = worker.onmessage;
    worker.onmessage = (e: MessageEvent) => {
      const data = e.data as {
        runId: string;
        type: string;
        percent?: number;
        message?: string;
        packages?: PythonPackageInfo[];
      };
      if (data.runId !== runId) {
        if (prevHandler) prevHandler.call(worker, e);
        return;
      }

      if (data.type === 'progress' || data.type === 'package_progress') {
        store.setPythonPkgStatus({
          installing: true,
          progress: data.percent ?? 50,
          message: data.message || 'Installing Python packages...',
          error: null,
        });
      } else if (data.type === 'packages_installed') {
        const list = data.packages || [];
        store.setInstalledPythonPackages(list);
        store.setPythonPkgStatus({
          installing: false,
          progress: 100,
          message: `Installed ${packages.join(', ')} successfully.`,
          error: null,
        });
        worker.onmessage = prevHandler;
        resolve(list);
      } else if (data.type === 'packages_error') {
        const errMsg = data.message || 'Failed to install Python packages.';
        store.setPythonPkgStatus({
          installing: false,
          progress: null,
          message: null,
          error: errMsg,
        });
        worker.onmessage = prevHandler;
        reject(new Error(errMsg));
      }
    };

    worker.postMessage({
      type: 'install_packages',
      runId,
      packages,
    });
  });
}

export function listPythonPackages(): Promise<PythonPackageInfo[]> {
  const store = useIdeStore.getState();
  const worker = getOrCreatePyWorker();
  const runId = `py_list_${Date.now()}`;

  return new Promise((resolve) => {
    const prevHandler = worker.onmessage;
    worker.onmessage = (e: MessageEvent) => {
      const data = e.data as {
        runId: string;
        type: string;
        packages?: PythonPackageInfo[];
      };
      if (data.runId !== runId) {
        if (prevHandler) prevHandler.call(worker, e);
        return;
      }
      worker.onmessage = prevHandler;
      if (data.type === 'packages_list') {
        const list = data.packages || [];
        store.setInstalledPythonPackages(list);
        resolve(list);
      } else {
        resolve([]);
      }
    };
    worker.postMessage({ type: 'list_packages', runId });
  });
}
