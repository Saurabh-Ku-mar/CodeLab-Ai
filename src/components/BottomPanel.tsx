import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, Globe, Info, Terminal, Trash2 } from 'lucide-react';
import { useIdeStore } from '../store/useIdeStore';

interface BottomPanelProps {
  onEvalConsole?: (code: string) => void;
}

export const BottomPanel: React.FC<BottomPanelProps> = ({ onEvalConsole }) => {
  const bottomTab = useIdeStore((s) => s.bottomTab);
  const setBottomTab = useIdeStore((s) => s.setBottomTab);
  const consoleEntries = useIdeStore((s) => s.consoleEntries);
  const clearConsole = useIdeStore((s) => s.clearConsole);
  const problems = useIdeStore((s) => s.problems);
  const outputEntries = useIdeStore((s) => s.outputEntries);
  const clearOutput = useIdeStore((s) => s.clearOutput);
  const networkEntries = useIdeStore((s) => s.networkEntries);
  const clearNetwork = useIdeStore((s) => s.clearNetwork);
  const pyodideProgress = useIdeStore((s) => s.pyodideProgress);
  const setActiveFile = useIdeStore((s) => s.setActiveFile);

  const [replInput, setReplInput] = useState('');

  const handleReplSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expr = replInput.trim();
    if (!expr || !onEvalConsole) return;
    useIdeStore.getState().appendConsole({ level: 'info', args: [`> ${expr}`], source: 'repl' });
    onEvalConsole(expr);
    setReplInput('');
  };

  return (
    <div className="flex h-full flex-col border-t border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426]">
      {/* Tab Bar */}
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-1 dark:border-[#1E2D45]">
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setBottomTab('console')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              bottomTab === 'console'
                ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>Console</span>
            {consoleEntries.length > 0 && (
              <span className="font-mono text-[11px] opacity-75">({consoleEntries.length})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setBottomTab('problems')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              bottomTab === 'problems'
                ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
            }`}
          >
            <AlertCircle className="h-3.5 w-3.5" />
            <span>Problems</span>
            {problems.length > 0 && (
              <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                ({problems.length})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setBottomTab('output')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              bottomTab === 'output'
                ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
            }`}
          >
            <span>Output</span>
            {outputEntries.length > 0 && (
              <span className="font-mono text-[11px] opacity-75">({outputEntries.length})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setBottomTab('network')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              bottomTab === 'network'
                ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Network</span>
            {networkEntries.length > 0 && (
              <span className="font-mono text-[11px] opacity-75">({networkEntries.length})</span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (bottomTab === 'console') clearConsole();
            else if (bottomTab === 'output') clearOutput();
            else if (bottomTab === 'network') clearNetwork();
          }}
          title="Clear current panel"
          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Pyodide loading progress */}
      {pyodideProgress !== null && (
        <div className="border-b border-slate-200 bg-cyan-500/5 px-3 py-1.5 dark:border-[#1E2D45]">
          <div className="mb-1 flex justify-between text-[11px] text-cyan-700 dark:text-cyan-300">
            <span>Initializing Pyodide WebAssembly Runtime</span>
            <span className="font-mono">{pyodideProgress}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#101D30]">
            <div
              className="h-full bg-cyan-500 transition-all"
              style={{ width: `${pyodideProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Panel Content */}
      <div className="min-h-0 flex-1 overflow-y-auto font-mono text-xs">
        {bottomTab === 'console' && (
          <div className="flex h-full flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {consoleEntries.length === 0 ? (
                <p className="p-2 text-slate-400 dark:text-[#718096]">
                  Console output from your preview and worker scripts will appear here.
                </p>
              ) : (
                consoleEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className={`border-b border-slate-100 px-2 py-1 whitespace-pre-wrap break-words dark:border-[#101D30] ${
                      entry.level === 'error'
                        ? 'bg-rose-500/5 text-rose-600 dark:text-rose-400'
                        : entry.level === 'warn'
                          ? 'bg-amber-500/5 text-amber-600 dark:text-amber-300'
                          : entry.level === 'result'
                            ? 'text-cyan-700 dark:text-cyan-300'
                            : entry.level === 'system'
                              ? 'text-slate-400 dark:text-[#718096]'
                              : 'text-slate-800 dark:text-[#F1F5F9]'
                    }`}
                  >
                    {entry.args.join(' ')}
                  </div>
                ))
              )}
            </div>
            {onEvalConsole && (
              <form
                onSubmit={handleReplSubmit}
                className="flex items-center border-t border-slate-200 px-2 py-1 dark:border-[#1E2D45]"
              >
                <span className="mr-2 text-cyan-600 dark:text-cyan-400">&gt;</span>
                <input
                  value={replInput}
                  onChange={(e) => setReplInput(e.target.value)}
                  placeholder="Evaluate JS in sandboxed preview..."
                  aria-label="Console REPL input"
                  className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-[#718096]"
                />
              </form>
            )}
          </div>
        )}

        {bottomTab === 'problems' && (
          <div className="p-2">
            {problems.length === 0 ? (
              <p className="p-2 text-slate-400 dark:text-[#718096]">
                No syntax, HTML, CSS, or JSON issues detected.
              </p>
            ) : (
              problems.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveFile(p.filePath)}
                  className="flex w-full items-start gap-2 rounded px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-[#101D30]"
                >
                  {p.severity === 'error' ? (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                  ) : p.severity === 'warning' ? (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                  ) : (
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-500" />
                  )}
                  <span className="min-w-0 flex-1 text-slate-800 dark:text-[#F1F5F9]">{p.message}</span>
                  <span className="shrink-0 text-slate-400 dark:text-[#718096]">
                    {p.filePath}:{p.line}:{p.column}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        {bottomTab === 'output' && (
          <div className="p-2">
            {outputEntries.length === 0 ? (
              <p className="p-2 text-slate-400 dark:text-[#718096]">
                Click Run on a Python or standalone script to view stdout, stderr, and runtime diagnostics.
              </p>
            ) : (
              outputEntries.map((entry) => (
                <div
                  key={entry.id}
                  className={`px-2 py-0.5 whitespace-pre-wrap break-words ${
                    entry.stream === 'error' || entry.stream === 'stderr'
                      ? 'text-rose-600 dark:text-rose-400'
                      : entry.stream === 'info'
                        ? 'text-cyan-700 dark:text-cyan-400'
                        : 'text-slate-800 dark:text-[#F1F5F9]'
                  }`}
                >
                  {entry.text}
                </div>
              ))
            )}
          </div>
        )}

        {bottomTab === 'network' && (
          <div className="p-2">
            {networkEntries.length === 0 ? (
              <p className="p-2 text-slate-400 dark:text-[#718096]">
                Fetch requests made by your previewed application will be recorded here.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-[#1E2D45] dark:text-[#718096]">
                    <th className="py-1 pr-3">Method</th>
                    <th className="py-1 pr-3">Status</th>
                    <th className="py-1 pr-3">URL</th>
                    <th className="py-1 text-right">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {networkEntries.map((req) => (
                    <tr key={req.id} className="border-b border-slate-100 dark:border-[#101D30]">
                      <td className="py-1 pr-3 font-semibold">{req.method}</td>
                      <td
                        className={`py-1 pr-3 ${
                          req.status === 'error'
                            ? 'text-rose-500'
                            : typeof req.status === 'number' && req.status >= 400
                              ? 'text-amber-500'
                              : 'text-emerald-500'
                        }`}
                      >
                        {req.status}
                      </td>
                      <td className="max-w-[260px] truncate py-1 pr-3">{req.url}</td>
                      <td className="py-1 text-right tabular-nums">{req.durationMs} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
