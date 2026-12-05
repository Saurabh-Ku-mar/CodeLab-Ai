import { transform } from 'sucrase';
import { useIdeStore } from '../../store/useIdeStore';

let activeJsWorker: Worker | null = null;
let activeJsTimeout: ReturnType<typeof setTimeout> | null = null;

let activePyWorker: Worker | null = null;
let activePyTimeout: ReturnType<typeof setTimeout> | null = null;

export function stopAllWorkers(): void {
  if (activeJsTimeout) {
    clearTimeout(activeJsTimeout);
    activeJsTimeout = null;
  }
  if (activeJsWorker) {
    activeJsWorker.terminate();
    activeJsWorker = null;
  }
  if (activePyTimeout) {
    clearTimeout(activePyTimeout);
    activePyTimeout = null;
  }
  if (activePyWorker) {
    activePyWorker.terminate();
    activePyWorker = null;
  }
  useIdeStore.getState().setIsRunning(false, 'Stopped');
  useIdeStore.getState().setPyodideProgress(null);
}

export function runJsInWorker(code: string, isTypeScript: boolean, fileName: string): void {
  const store = useIdeStore.getState();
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

  activeJsTimeout = setTimeout(() => {
    if (activeJsWorker === worker) {
      worker.terminate();
      activeJsWorker = null;
      store.appendConsole({
        level: 'error',
        args: ['Execution timed out after 5,000 ms (worker terminated).'],
        source: 'worker',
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
      store.appendConsole({ level: data.level || 'log', args: data.args, source: fileName });
    } else if (data.type === 'error') {
      if (activeJsTimeout) clearTimeout(activeJsTimeout);
      store.appendConsole({ level: 'error', args: [data.message || 'Execution error'], source: fileName });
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

export function runPythonInPyodide(code: string, fileName: string): void {
  const store = useIdeStore.getState();
  store.setBottomTab('output');
  store.clearOutput();
  store.setIsRunning(true, 'Loading Python runtime...');
  store.setPyodideProgress(10);

  if (!activePyWorker) {
    activePyWorker = new Worker(new URL('../../workers/pyodide.worker.ts', import.meta.url), {
      type: 'module',
    });
  }

  const worker = activePyWorker;
  const runId = `py_${Date.now()}`;

  if (activePyTimeout) clearTimeout(activePyTimeout);
  activePyTimeout = setTimeout(() => {
    if (activePyWorker === worker) {
      worker.terminate();
      activePyWorker = null;
      store.appendOutput({
        stream: 'error',
        text: 'Python execution timed out after 30 seconds and the worker was terminated.',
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
      durationMs?: number;
    };
    if (data.runId !== runId) return;

    if (data.type === 'progress') {
      store.setPyodideProgress(data.percent ?? 50);
      store.setIsRunning(true, data.message || 'Loading Pyodide...');
    } else if (data.type === 'stdout' && data.text !== undefined) {
      store.appendOutput({ stream: 'stdout', text: data.text });
    } else if (data.type === 'stderr' && data.text !== undefined) {
      store.appendOutput({ stream: 'stderr', text: data.text });
    } else if (data.type === 'error') {
      if (activePyTimeout) clearTimeout(activePyTimeout);
      store.appendOutput({ stream: 'error', text: data.message || 'Python runtime error' });
      store.setPyodideProgress(null);
      store.setIsRunning(false, 'Error');
    } else if (data.type === 'done') {
      if (activePyTimeout) clearTimeout(activePyTimeout);
      store.appendOutput({
        stream: 'info',
        text: `Process finished (${fileName}) in ${data.durationMs ?? 0} ms`,
      });
      store.setPyodideProgress(null);
      store.setIsRunning(false, 'Ready');
    }
  };

  worker.onerror = (err) => {
    if (activePyTimeout) clearTimeout(activePyTimeout);
    store.appendOutput({
      stream: 'error',
      text: `Pyodide worker failed: ${err.message || 'Network or WebAssembly error. Check internet access for CDN Pyodide loading.'}`,
    });
    store.setPyodideProgress(null);
    store.setIsRunning(false, 'Error');
    worker.terminate();
    if (activePyWorker === worker) activePyWorker = null;
  };

  worker.postMessage({ code, runId });
}
