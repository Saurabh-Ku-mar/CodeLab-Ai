/// <reference lib="webworker" />

self.onmessage = (event: MessageEvent<{ code: string; runId: string }>) => {
  const { code, runId } = event.data;

  const format = (val: unknown): string => {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    if (val instanceof Error) return val.stack || val.message;
    if (typeof val === 'object') {
      try {
        return JSON.stringify(val, null, 2);
      } catch {
        return String(val);
      }
    }
    return String(val);
  };

  const sandboxConsole = {
    log: (...args: unknown[]) => self.postMessage({ runId, type: 'log', level: 'log', args: args.map(format) }),
    info: (...args: unknown[]) => self.postMessage({ runId, type: 'log', level: 'info', args: args.map(format) }),
    warn: (...args: unknown[]) => self.postMessage({ runId, type: 'log', level: 'warn', args: args.map(format) }),
    error: (...args: unknown[]) => self.postMessage({ runId, type: 'log', level: 'error', args: args.map(format) }),
  };

  const start = performance.now();
  try {
    const fn = new Function('console', `"use strict";\n${code}`);
    const result = fn(sandboxConsole);
    if (result !== undefined) {
      self.postMessage({ runId, type: 'log', level: 'result', args: [format(result)] });
    }
    self.postMessage({
      runId,
      type: 'done',
      durationMs: Math.round(performance.now() - start),
    });
  } catch (err: unknown) {
    self.postMessage({
      runId,
      type: 'error',
      message: format(err),
      durationMs: Math.round(performance.now() - start),
    });
  }
};
