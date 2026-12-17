/// <reference lib="webworker" />

interface PyodideFS {
  mkdirTree: (path: string) => void;
  writeFile: (path: string, data: string | Uint8Array) => void;
}

interface PyodideInstance {
  FS: PyodideFS;
  globals: {
    set: (key: string, value: unknown) => void;
    get: (key: string) => unknown;
  };
  setStdout: (opts: { batched: (text: string) => void }) => void;
  setStderr: (opts: { batched: (text: string) => void }) => void;
  loadPackage: (packages: string | string[]) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
  pyimport: (name: string) => unknown;
}

type WorkerCommand =
  | {
      type: 'run';
      runId: string;
      code: string;
      fileName: string;
      files?: Array<{ path: string; content: string }>;
      stdinLines?: string[];
    }
  | {
      type: 'input_response';
      runId: string;
      value: string;
    }
  | {
      type: 'install_packages';
      runId: string;
      packages: string[];
    }
  | {
      type: 'list_packages';
      runId: string;
    }
  | {
      type: 'reset';
      runId: string;
    };

let pyodide: PyodideInstance | null = null;
let helpersBootstrapped = false;
const pendingInputs = new Map<string, (value: string) => void>();
let activeStdinQueue: string[] = [];

const PYODIDE_BUILTINS = new Set([
  'numpy',
  'pandas',
  'matplotlib',
  'sympy',
  'pillow',
  'scipy',
  'scikit-learn',
  'micropip',
  'regex',
  'pyyaml',
  'beautifulsoup4',
  'lxml',
  'networkx',
]);

async function ensurePyodide(runId: string): Promise<PyodideInstance> {
  if (pyodide) {
    return pyodide;
  }

  self.postMessage({
    runId,
    type: 'progress',
    percent: 15,
    message: 'Downloading Pyodide WebAssembly runtime...',
  });
  const modUrl = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/pyodide.mjs';
  const pyModule = (await import(/* @vite-ignore */ modUrl)) as {
    loadPyodide: (config: { indexURL: string }) => Promise<PyodideInstance>;
  };

  self.postMessage({
    runId,
    type: 'progress',
    percent: 55,
    message: 'Initializing Python 3 WebAssembly VM...',
  });
  pyodide = await pyModule.loadPyodide({
    indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/',
  });

  if (!helpersBootstrapped) {
    await bootstrapPythonHelpers(pyodide);
    helpersBootstrapped = true;
  }

  self.postMessage({
    runId,
    type: 'progress',
    percent: 100,
    message: 'Python 3 runtime ready',
  });
  return pyodide;
}

async function bootstrapPythonHelpers(py: PyodideInstance): Promise<void> {
  (globalThis as Record<string, unknown>).__codelab_request_input__ = (
    runId: string,
    promptText: string
  ): Promise<string> => {
    if (activeStdinQueue.length > 0) {
      const next = activeStdinQueue.shift() ?? '';
      return Promise.resolve(next);
    }
    return new Promise<string>((resolve) => {
      pendingInputs.set(runId, resolve);
      self.postMessage({
        runId,
        type: 'input-request',
        prompt: promptText || 'input():',
      });
    });
  };

  (globalThis as Record<string, unknown>).__codelab_emit_image__ = (
    runId: string,
    dataUrl: string,
    caption: string
  ) => {
    self.postMessage({
      runId,
      type: 'image',
      dataUrl,
      caption,
    });
  };

  await py.runPythonAsync(`
import ast
import builtins
import io
import os
import sys
import traceback
import base64
from js import __codelab_request_input__, __codelab_emit_image__

os.makedirs('/workspace', exist_ok=True)
if '/workspace' not in sys.path:
    sys.path.insert(0, '/workspace')
os.chdir('/workspace')

async def __codelab_async_input__(prompt=''):
    if prompt:
        sys.stdout.write(str(prompt))
        sys.stdout.flush()
    val = await __codelab_request_input__(__codelab_current_run_id__, str(prompt))
    return str(val)

class _CodelabInputTransformer(ast.NodeTransformer):
    def __init__(self):
        self.async_funcs = set()
        self.has_input = False

    def _contains_input(self, node):
        for child in ast.walk(node):
            if isinstance(child, ast.Call) and isinstance(child.func, ast.Name) and child.func.id == 'input':
                return True
        return False

    def visit_FunctionDef(self, node):
        if self._contains_input(node):
            self.async_funcs.add(node.name)
            self.has_input = True
            self.generic_visit(node)
            return ast.AsyncFunctionDef(
                name=node.name,
                args=node.args,
                body=node.body,
                decorator_list=node.decorator_list,
                returns=node.returns,
                type_comment=getattr(node, 'type_comment', None),
            )
        return self.generic_visit(node)

    def visit_Call(self, node):
        self.generic_visit(node)
        if isinstance(node.func, ast.Name):
            if node.func.id == 'input':
                self.has_input = True
                return ast.Await(
                    value=ast.Call(
                        func=ast.Name(id='__codelab_async_input__', ctx=ast.Load()),
                        args=node.args,
                        keywords=node.keywords,
                    )
                )
            if node.func.id in self.async_funcs:
                return ast.Await(value=node)
        return node

def __codelab_sync_workspace__(file_list):
    # Remove stale user modules from sys.modules so edits to helper .py modules reload cleanly
    to_delete = []
    for mod_name, mod_obj in list(sys.modules.items()):
        mod_file = getattr(mod_obj, '__file__', None)
        if isinstance(mod_file, str) and mod_file.startswith('/workspace'):
            to_delete.append(mod_name)
    for mod_name in to_delete:
        sys.modules.pop(mod_name, None)

    for item in file_list:
        rel = str(item['path']).lstrip('/')
        if not rel or '..' in rel:
            continue
        full_path = os.path.join('/workspace', rel)
        parent_dir = os.path.dirname(full_path)
        if parent_dir:
            os.makedirs(parent_dir, exist_ok=True)
        with open(full_path, 'w', encoding='utf-8') as f:
            f.write(str(item['content']))

def __codelab_flush_matplotlib__(run_id):
    if 'matplotlib.pyplot' in sys.modules:
        plt = sys.modules['matplotlib.pyplot']
        fignums = list(plt.get_fignums())
        for idx, num in enumerate(fignums, start=1):
            fig = plt.figure(num)
            buf = io.BytesIO()
            fig.savefig(buf, format='png', bbox_inches='tight', dpi=130)
            buf.seek(0)
            b64 = base64.b64encode(buf.read()).decode('ascii')
            __codelab_emit_image__(run_id, 'data:image/png;base64,' + b64, f'Figure {idx}')
        if fignums:
            plt.close('all')

def __codelab_prepare_input__(queue_list):
    remaining = list(queue_list)
    def _sync_input(prompt=''):
        if prompt:
            sys.stdout.write(str(prompt))
            sys.stdout.flush()
        if remaining:
            return remaining.pop(0)
        raise EOFError('Interactive input() inside a comprehension/lambda requires pre-queued stdin lines in the Output bar.')
    builtins.input = _sync_input

def __codelab_transform_code__(source, filename):
    tree = ast.parse(source, filename=filename, mode='exec')
    # First collect async function names before transforming calls
    collector = _CodelabInputTransformer()
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef) and collector._contains_input(node):
            collector.async_funcs.add(node.name)
    if not collector._contains_input(tree):
        return None
    transformed = collector.visit(tree)
    ast.fix_missing_locations(transformed)
    return compile(transformed, filename, 'exec', flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)
`);
}

function syncFilesToVfs(py: PyodideInstance, files: Array<{ path: string; content: string }>) {
  py.FS.mkdirTree('/workspace');
  for (const f of files) {
    const clean = f.path.replace(/^\/+/, '');
    if (!clean || clean.includes('..')) continue;
    const full = `/workspace/${clean}`;
    const lastSlash = full.lastIndexOf('/');
    if (lastSlash > 0) {
      py.FS.mkdirTree(full.slice(0, lastSlash));
    }
    py.FS.writeFile(full, f.content);
  }
}

async function listInstalledPackages(py: PyodideInstance): Promise<Array<{ name: string; version: string }>> {
  try {
    await py.loadPackage('micropip');
    const jsonStr = await py.runPythonAsync(`
import json, micropip
pkgs = micropip.list()
json.dumps([{"name": str(k), "version": str(v.version)} for k, v in pkgs.items()])
`);
    if (typeof jsonStr === 'string') {
      return JSON.parse(jsonStr) as Array<{ name: string; version: string }>;
    }
  } catch {
    // Fallback if micropip is unavailable
  }
  return [];
}

self.onmessage = async (event: MessageEvent<WorkerCommand>) => {
  const cmd = event.data;

  if (cmd.type === 'input_response') {
    const resolver = pendingInputs.get(cmd.runId);
    if (resolver) {
      pendingInputs.delete(cmd.runId);
      resolver(cmd.value);
    }
    return;
  }

  if (cmd.type === 'reset') {
    for (const [, resolve] of pendingInputs) {
      resolve('');
    }
    pendingInputs.clear();
    activeStdinQueue = [];
    pyodide = null;
    helpersBootstrapped = false;
    self.postMessage({ runId: cmd.runId, type: 'reset_done' });
    return;
  }

  if (cmd.type === 'list_packages') {
    try {
      const py = await ensurePyodide(cmd.runId);
      const packages = await listInstalledPackages(py);
      self.postMessage({ runId: cmd.runId, type: 'packages_list', packages });
    } catch (err: unknown) {
      self.postMessage({
        runId: cmd.runId,
        type: 'packages_error',
        message: err instanceof Error ? err.message : String(err),
      });
    }
    return;
  }

  if (cmd.type === 'install_packages') {
    const { runId, packages } = cmd;
    try {
      const py = await ensurePyodide(runId);
      const cleanPkgs = packages.map((p) => p.trim()).filter(Boolean);
      if (cleanPkgs.length === 0) {
        self.postMessage({ runId, type: 'packages_installed', packages: await listInstalledPackages(py) });
        return;
      }

      self.postMessage({
        runId,
        type: 'package_progress',
        percent: 25,
        message: `Loading micropip installer...`,
      });
      await py.loadPackage('micropip');

      const builtinList = cleanPkgs.filter((p) =>
        PYODIDE_BUILTINS.has(p.toLowerCase().split(/[<>=!~[]/)[0])
      );
      const pypiList = cleanPkgs.filter(
        (p) => !PYODIDE_BUILTINS.has(p.toLowerCase().split(/[<>=!~[]/)[0])
      );

      if (builtinList.length > 0) {
        self.postMessage({
          runId,
          type: 'package_progress',
          percent: 55,
          message: `Loading Pyodide scientific wheels: ${builtinList.join(', ')}...`,
        });
        await py.loadPackage(builtinList);
      }

      if (pypiList.length > 0) {
        self.postMessage({
          runId,
          type: 'package_progress',
          percent: 78,
          message: `Installing pure-Python packages via micropip: ${pypiList.join(', ')}...`,
        });
        py.globals.set('__codelab_pkgs_to_install__', pypiList);
        await py.runPythonAsync(`
import micropip
await micropip.install(list(__codelab_pkgs_to_install__))
`);
      }

      const installed = await listInstalledPackages(py);
      self.postMessage({
        runId,
        type: 'packages_installed',
        packages: installed,
        installedNames: cleanPkgs,
      });
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      const hint = rawMsg.includes('pure Python')
        ? `${rawMsg}\nNote: Only pure-Python PyPI wheels or prebuilt Pyodide WASM packages can run in the browser.`
        : rawMsg;
      self.postMessage({
        runId,
        type: 'packages_error',
        message: hint,
      });
    }
    return;
  }

  // Default: 'run'
  const { code, runId, fileName, files = [], stdinLines = [] } = cmd;
  const start = performance.now();
  activeStdinQueue = [...stdinLines];

  try {
    const py = await ensurePyodide(runId);

    // Force matplotlib Agg backend safely before user imports matplotlib
    await py.runPythonAsync(`
import os
os.environ.setdefault('MPLBACKEND', 'Agg')
`);

    if (files.length > 0) {
      syncFilesToVfs(py, files);
      py.globals.set('__codelab_file_sync__', files);
      await py.runPythonAsync('__codelab_sync_workspace__(list(__codelab_file_sync__))');
    }

    py.globals.set('__codelab_current_run_id__', runId);
    py.globals.set('__codelab_user_source__', code);
    py.globals.set('__codelab_user_filename__', fileName || 'main.py');
    py.globals.set('__codelab_stdin_queue__', activeStdinQueue);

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

    await py.runPythonAsync(`
__codelab_prepare_input__(list(__codelab_stdin_queue__))
`);

    const transformedCodeObj = await py.runPythonAsync(
      `__codelab_transform_code__(__codelab_user_source__, __codelab_user_filename__)`
    );

    if (transformedCodeObj) {
      await py.runPythonAsync(`
__codelab_ns__ = {'__name__': '__main__', '__file__': '/workspace/' + __codelab_user_filename__, '__codelab_async_input__': __codelab_async_input__}
__codelab_code_obj__ = __codelab_transform_code__(__codelab_user_source__, __codelab_user_filename__)
__codelab_coro__ = eval(__codelab_code_obj__, __codelab_ns__)
if hasattr(__codelab_coro__, '__await__'):
    await __codelab_coro__
`);
    } else {
      const result = await py.runPythonAsync(code);
      if (result !== undefined && result !== null) {
        self.postMessage({ runId, type: 'stdout', text: String(result) });
      }
    }

    await py.runPythonAsync(`__codelab_flush_matplotlib__(__codelab_current_run_id__)`);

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
  } finally {
    pendingInputs.delete(runId);
  }
};
