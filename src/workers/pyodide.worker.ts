/// <reference lib="webworker" />

interface PyodideInstance {
  setStdout: (opts: { batched: (text: string) => void }) => void;
  setStderr: (opts: { batched: (text: string) => void }) => void;
  runPythonAsync: (code: string) => Promise<unknown>;
}

declare global {
  interface WorkerGlobalScope {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInstance>;
  }
}

let pyodide: PyodideInstance | null = null;

async function ensurePyodide(runId: string): Promise<PyodideInstance> {
  if (pyodide) return pyodide;

  self.postMessage({ runId, type: 'progress', percent: 15, message: 'Downloading Pyodide runtime...' });
  const modUrl = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/pyodide.mjs';
  const pyModule = (await import(/* @vite-ignore */ modUrl)) as {
    loadPyodide: (config: { indexURL: string }) => Promise<PyodideInstance>;
  };

  self.postMessage({ runId, type: 'progress', percent: 55, message: 'Initializing Python WebAssembly VM...' });
  pyodide = await pyModule.loadPyodide({
    indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/',
  });

  self.postMessage({ runId, type: 'progress', percent: 100, message: 'Python 3 runtime ready' });
  return pyodide;
}

self.onmessage = async (event: MessageEvent<{ code: string; runId: string }>) => {
  const { code, runId } = event.data;
  const start = performance.now();

  try {
    const py = await ensurePyodide(runId);

    py.setStdout({
      batched: (text: string) => {
        self.postMessage({ runId, type: 'stdout', text });
      },
    });
    py.setStderr({
      batched: (text: string) => {
        self.postMessage({ runId, type: 'stderr', text });
      },
    });

    const result = await py.runPythonAsync(code);
    if (result !== undefined && result !== null) {
      self.postMessage({ runId, type: 'stdout', text: String(result) });
    }
    self.postMessage({
      runId,
      type: 'done',
      durationMs: Math.round(performance.now() - start),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    self.postMessage({
      runId,
      type: 'error',
      message,
      durationMs: Math.round(performance.now() - start),
    });
  }
};
