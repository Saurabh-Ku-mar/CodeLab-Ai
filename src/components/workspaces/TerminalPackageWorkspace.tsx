import React, { useState } from 'react';
import {
  Box,
  Download,
  Play,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import { runPyodideOnce } from '../../lib/academy/runtimeRunner';
import { useIdeStore } from '../../store/useIdeStore';
import { LinuxTerminalPanel } from '../LinuxTerminalPanel';

interface ReplLine {
  id: string;
  code: string;
  stdout: string;
  stderr: string;
  durationMs: number;
}

export const TerminalPackageWorkspace: React.FC = () => {
  const installedPythonPackages = useIdeStore((s) => s.installedPythonPackages);
  const [tab, setTab] = useState<'repl' | 'packages' | 'linux'>('repl');
  const [command, setCommand] = useState('import sys; print("Python", sys.version.split()[0])');
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<ReplLine[]>([]);
  const [pkgName, setPkgName] = useState('tabulate');
  const [pkgLog, setPkgLog] = useState<string>('');
  const [pkgInstalling, setPkgInstalling] = useState(false);
  const [installedList, setInstalledList] = useState<string[]>(
    installedPythonPackages.map((p) => `${p.name}==${p.version}`)
  );

  const runRepl = async (expr?: string) => {
    const code = (expr ?? command).trim();
    if (!code || running) return;
    setRunning(true);
    try {
      const wrapped = `${code}\n`;
      const res = await runPyodideOnce(wrapped, 'repl.py');
      setHistory((prev) => [
        {
          id: `repl_${Date.now()}`,
          code,
          stdout: res.stdout,
          stderr: res.stderr,
          durationMs: res.durationMs,
        },
        ...prev,
      ]);
      if (!expr) setCommand('');
    } finally {
      setRunning(false);
    }
  };

  const inspectOrInstall = async (mode: 'list' | 'install') => {
    setPkgInstalling(true);
    try {
      const cleanName = pkgName.trim().replace(/[^A-Za-z0-9_.\-=<>\[\]]/g, '');
      if (mode === 'install' && !cleanName) {
        setPkgLog('Please enter a valid pure-Python PyPI package name.');
        return;
      }
      const script =
        mode === 'list'
          ? `import importlib.metadata as md\npkgs = sorted(f"{d.metadata['Name']}=={d.version}" for d in md.distributions() if d.metadata.get('Name'))\nprint("\\n".join(pkgs))`
          : `import micropip\nawait micropip.install(${JSON.stringify(cleanName)})\nimport importlib.metadata as md\nprint("INSTALLED_OK")\nprint("\\n".join(sorted(f"{d.metadata['Name']}=={d.version}" for d in md.distributions() if d.metadata.get('Name'))))`;
      const res = await runPyodideOnce(script, 'pkg_mgr.py', '', 45_000);
      if (res.stderr) {
        setPkgLog(`Error:\n${res.stderr}`);
      } else {
        const lines = res.stdout
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l && l !== 'INSTALLED_OK');
        if (lines.length > 0) setInstalledList(lines);
        setPkgLog(
          mode === 'install'
            ? `Successfully installed "${cleanName}" in this browser session (${res.durationMs} ms).`
            : `Detected ${lines.length} installed Python package(s) in Pyodide.`
        );
      }
    } finally {
      setPkgInstalling(false);
    }
  };

  const exportRequirements = () => {
    const content = installedList.length
      ? `${installedList.join('\n')}\n`
      : '# Add project dependencies below\n';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'requirements.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 pb-20 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Terminal &amp; Package Manager
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
            Real Python 3 REPL via Pyodide WebAssembly, micropip package inspection, or isolated backend Linux sandbox.
          </p>
        </div>
        <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-1 dark:border-[#1E2D45] dark:bg-[#091426]">
          <button
            type="button"
            onClick={() => setTab('repl')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'repl' ? 'bg-cyan-500 text-[#04101d]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            Python REPL
          </button>
          <button
            type="button"
            onClick={() => setTab('packages')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'packages' ? 'bg-cyan-500 text-[#04101d]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            Packages &amp; requirements.txt
          </button>
          <button
            type="button"
            onClick={() => setTab('linux')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'linux' ? 'bg-cyan-500 text-[#04101d]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Backend Linux Sandbox
          </button>
        </div>
      </header>

      {tab === 'repl' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="space-y-2">
            <label
              htmlFor="repl-input"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Execute Python Statement or Snippet (Pyodide Web Worker)
            </label>
            <textarea
              id="repl-input"
              rows={3}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void runRepl();
                }
              }}
              placeholder="print(sum(range(1, 11)))"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Python Version', code: 'import sys; print(sys.version)' },
                  { label: 'Installed Modules', code: 'import sys; print(len(sys.modules), "loaded")' },
                  { label: 'List Comprehension', code: 'print([x*x for x in range(1, 8)])' },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => void runRepl(q.code)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-cyan-500 dark:border-[#1E2D45] dark:text-[#A8B6C8]"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistory([])}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-500 hover:text-rose-500 dark:border-[#1E2D45]"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Clear
                  </button>
                )}
                <button
                  type="button"
                  disabled={running || !command.trim()}
                  onClick={() => void runRepl()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{running ? 'Running...' : 'Run (Ctrl+Enter)'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {history.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-[#1E2D45] dark:text-[#A8B6C8]">
                No fake shell output here — every snippet runs inside a real Python 3 Pyodide Web Worker.
              </div>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="text-cyan-600 dark:text-cyan-400">&gt;&gt;&gt; {item.code}</span>
                    <span>{item.durationMs} ms</span>
                  </div>
                  {item.stdout && (
                    <pre className="whitespace-pre-wrap text-emerald-700 dark:text-emerald-300">
                      {item.stdout}
                    </pre>
                  )}
                  {item.stderr && (
                    <pre className="whitespace-pre-wrap text-rose-700 dark:text-rose-300">
                      {item.stderr}
                    </pre>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {tab === 'packages' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              placeholder="e.g. tabulate, pydantic, sympy"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-white"
            />
            <button
              type="button"
              disabled={pkgInstalling}
              onClick={() => void inspectOrInstall('install')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              <Box className="h-3.5 w-3.5" />
              <span>{pkgInstalling ? 'Working...' : 'Install via micropip'}</span>
            </button>
            <button
              type="button"
              disabled={pkgInstalling}
              onClick={() => void inspectOrInstall('list')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-cyan-500 dark:border-[#1E2D45] dark:text-[#A8B6C8]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Inspect Installed</span>
            </button>
            <button
              type="button"
              onClick={exportRequirements}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
            >
              <Download className="h-3.5 w-3.5" />
              <span>requirements.txt</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-[#A8B6C8]">
            Browser Pyodide supports pure-Python wheels and built-in scientific packages (numpy, pandas, etc.) via micropip. Packages requiring OS compilation need the isolated Linux sandbox.
          </p>

          {pkgLog && (
            <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200">
              {pkgLog}
            </pre>
          )}

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Active requirements.txt Preview ({installedList.length} packages)
            </div>
            <pre className="max-h-60 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-emerald-300">
              {installedList.length > 0
                ? installedList.join('\n')
                : '# Click "Inspect Installed" to read active Pyodide package versions'}
            </pre>
          </div>
        </section>
      )}

      {tab === 'linux' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#A8B6C8]">
            Isolated backend shell connects to an ephemeral Linux container when <code className="font-mono text-cyan-500">E2B_API_KEY</code> is configured on the server. Untrusted commands are never run on the host server.
          </div>
          <div className="h-[420px]">
            <LinuxTerminalPanel />
          </div>
        </section>
      )}
    </div>
  );
};
