import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Database,
  Download,
  Globe,
  History,
  Info,
  Keyboard,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react';
import { copyToClipboard } from '../lib/clipboard';
import {
  evalPythonReplInPyodide,
  resetPythonSession,
  submitPythonInput,
} from '../lib/runtimes/workerRunners';
import { useIdeStore } from '../store/useIdeStore';
import { LinuxTerminalPanel } from './LinuxTerminalPanel';

interface BottomPanelProps {
  onEvalConsole?: (code: string) => void;
  onExplainError?: () => void;
}

export const BottomPanel: React.FC<BottomPanelProps> = ({ onEvalConsole, onExplainError }) => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const bottomTab = useIdeStore((s) => s.bottomTab);
  const setBottomTab = useIdeStore((s) => s.setBottomTab);
  const consoleEntries = useIdeStore((s) => s.consoleEntries);
  const clearConsole = useIdeStore((s) => s.clearConsole);
  const problems = useIdeStore((s) => s.problems);
  const outputEntries = useIdeStore((s) => s.outputEntries);
  const outputImages = useIdeStore((s) => s.outputImages);
  const clearOutput = useIdeStore((s) => s.clearOutput);
  const pendingInputPrompt = useIdeStore((s) => s.pendingInputPrompt);
  const stdinQueue = useIdeStore((s) => s.stdinQueue);
  const setStdinQueue = useIdeStore((s) => s.setStdinQueue);
  const networkEntries = useIdeStore((s) => s.networkEntries);
  const clearNetwork = useIdeStore((s) => s.clearNetwork);
  const executionHistory = useIdeStore((s) => s.executionHistory);
  const clearExecutionHistory = useIdeStore((s) => s.clearExecutionHistory);
  const pyodideProgress = useIdeStore((s) => s.pyodideProgress);
  const pythonSessionVars = useIdeStore((s) => s.pythonSessionVars);
  const setActiveFile = useIdeStore((s) => s.setActiveFile);

  const [replInput, setReplInput] = useState('');
  const [pyReplInput, setPyReplInput] = useState('');
  const [liveInputVal, setLiveInputVal] = useState('');
  const [showStdinDrawer, setShowStdinDrawer] = useState(false);
  const [showVarsDrawer, setShowVarsDrawer] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const outputEndRef = useRef<HTMLDivElement | null>(null);
  const promptInputRef = useRef<HTMLInputElement | null>(null);

  const hasPythonContext = Boolean(
    activeProject?.runtimeMode === 'python' ||
      activeProject?.files.some((f) => f.language === 'python' || f.language === 'bash')
  );
  const hasOutputErrors = outputEntries.some(
    (entry) => entry.stream === 'error' || entry.stream === 'stderr'
  );

  useEffect(() => {
    if (bottomTab === 'output' && outputEndRef.current) {
      outputEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [outputEntries.length, outputImages.length, bottomTab]);

  useEffect(() => {
    if (pendingInputPrompt) {
      setBottomTab('output');
      setTimeout(() => promptInputRef.current?.focus(), 40);
    }
  }, [pendingInputPrompt, setBottomTab]);

  const handleReplSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expr = replInput.trim();
    if (!expr || !onEvalConsole) return;
    useIdeStore.getState().appendConsole({ level: 'info', args: [`> ${expr}`], source: 'repl' });
    onEvalConsole(expr);
    setReplInput('');
  };

  const handleLiveInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingInputPrompt) return;
    submitPythonInput(liveInputVal);
    setLiveInputVal('');
  };

  const handlePyReplSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expr = pyReplInput.trim();
    if (!expr) return;
    evalPythonReplInPyodide(expr);
    setPyReplInput('');
  };

  const handleCopyOutput = async () => {
    const text = outputEntries.map((e) => e.text).join('\n');
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedOutput(true);
      setTimeout(() => setCopiedOutput(false), 1800);
    }
  };

  return (
    <div className="flex h-full flex-col border-t border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426]">
      {/* Tab Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-1 dark:border-[#1E2D45]">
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
            {(outputEntries.length > 0 || outputImages.length > 0) && (
              <span className="font-mono text-[11px] opacity-75">
                ({outputEntries.length + outputImages.length})
              </span>
            )}
            {pendingInputPrompt && (
              <span className="ml-1 inline-block h-2 w-2 animate-pulse rounded-full bg-amber-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setBottomTab('linux-terminal')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              bottomTab === 'linux-terminal'
                ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>Linux Terminal</span>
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

          <button
            type="button"
            onClick={() => setBottomTab('history')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              bottomTab === 'history'
                ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>History</span>
            {executionHistory.length > 0 && (
              <span className="font-mono text-[11px] opacity-75">({executionHistory.length})</span>
            )}
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {bottomTab === 'output' && hasPythonContext && (
            <>
              {hasOutputErrors && onExplainError && (
                <button
                  type="button"
                  onClick={onExplainError}
                  title="Ask AI to explain this Python error simply and propose a fix"
                  className="flex items-center gap-1 whitespace-nowrap rounded bg-rose-500/15 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-500/25 dark:text-rose-300"
                >
                  <Sparkles className="h-3 w-3" />
                  <span className="hidden sm:inline">Explain Error</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowVarsDrawer((v) => !v)}
                title="Inspect variables stored in persistent Python session"
                className={`flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium ${
                  showVarsDrawer
                    ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
                }`}
              >
                <Database className="h-3 w-3" />
                <span className="hidden sm:inline">Vars ({pythonSessionVars.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setShowStdinDrawer((v) => !v)}
                title="Configure pre-queued stdin lines for Python input()"
                className={`flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium ${
                  showStdinDrawer || stdinQueue.trim()
                    ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
                }`}
              >
                <Keyboard className="h-3 w-3" />
                <span className="hidden sm:inline">Stdin</span>
              </button>
              <button
                type="button"
                onClick={resetPythonSession}
                title="Reset Python WebAssembly interpreter session"
                className="flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
              >
                <RotateCcw className="h-3 w-3" />
                <span className="hidden sm:inline">Reset Python</span>
              </button>
            </>
          )}
          {bottomTab === 'output' && outputEntries.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCopyOutput()}
              title="Copy output text"
              className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
            >
              {copiedOutput ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          )}
          {bottomTab !== 'linux-terminal' && (
            <button
              type="button"
              onClick={() => {
                if (bottomTab === 'console') clearConsole();
                else if (bottomTab === 'output') clearOutput();
                else if (bottomTab === 'network') clearNetwork();
                else if (bottomTab === 'history') clearExecutionHistory();
              }}
              title="Clear current panel"
              className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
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

      {/* Optional Session Variable Inspector */}
      {bottomTab === 'output' && showVarsDrawer && (
        <div className="max-h-28 overflow-y-auto border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] dark:border-[#1E2D45] dark:bg-[#050B16]">
          {pythonSessionVars.length === 0 ? (
            <span className="text-slate-500 dark:text-[#718096]">
              No active Python session variables yet. Run a Python script or REPL command below.
            </span>
          ) : (
            <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
              {pythonSessionVars.map((v) => (
                <div
                  key={v.name}
                  className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2 py-1 font-mono dark:border-[#1E2D45] dark:bg-[#091426]"
                >
                  <span className="truncate font-semibold text-cyan-700 dark:text-cyan-300">
                    {v.name}
                  </span>
                  <span className="truncate text-slate-500 dark:text-[#A8B6C8]" title={v.preview}>
                    {v.typeName}: {v.preview}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Optional pre-queued Stdin Drawer */}
      {bottomTab === 'output' && showStdinDrawer && (
        <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]">
          <div className="mb-1 flex items-center justify-between text-[11px] text-slate-600 dark:text-[#A8B6C8]">
            <span>Pre-queued stdin lines (one per Python input() call; leave empty for interactive prompt):</span>
            {stdinQueue && (
              <button
                type="button"
                onClick={() => setStdinQueue('')}
                className="text-cyan-600 hover:underline dark:text-cyan-400"
              >
                Clear stdin
              </button>
            )}
          </div>
          <textarea
            rows={2}
            value={stdinQueue}
            onChange={(e) => setStdinQueue(e.target.value)}
            placeholder={'Alice\n42'}
            className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#F1F5F9]"
          />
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
                className="flex items-center border-t border-slate-200 px-2 py-1.5 dark:border-[#1E2D45]"
              >
                <span className="mr-2 text-cyan-600 dark:text-cyan-400">&gt;</span>
                <input
                  value={replInput}
                  onChange={(e) => setReplInput(e.target.value)}
                  placeholder="Evaluate JS expression in sandbox..."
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
                No syntax, HTML, CSS, JSON, or Python issues detected.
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
          <div className="flex h-full flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {outputEntries.length === 0 && outputImages.length === 0 && !pendingInputPrompt ? (
                <p className="p-2 text-slate-400 dark:text-[#718096]">
                  Click Run on a Python or standalone script to view stdout, stderr, Matplotlib charts, and interactive input().
                </p>
              ) : (
                <>
                  {outputEntries.map((entry) => (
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
                  ))}

                  {outputImages.length > 0 && (
                    <div className="mt-3 grid gap-3 px-2 sm:grid-cols-2">
                      {outputImages.map((img) => (
                        <div
                          key={img.id}
                          className="overflow-hidden rounded-lg border border-slate-200 bg-white p-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                        >
                          <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-[#A8B6C8]">
                            <span>{img.caption || 'Matplotlib Output'}</span>
                            <a
                              href={img.dataUrl}
                              download="plot.png"
                              className="inline-flex items-center gap-1 text-cyan-600 hover:underline dark:text-cyan-400"
                            >
                              <Download className="h-3 w-3" />
                              Save PNG
                            </a>
                          </div>
                          <img
                            src={img.dataUrl}
                            alt={img.caption || 'Python plot'}
                            className="max-h-72 w-full rounded bg-white object-contain"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  <div ref={outputEndRef} />
                </>
              )}
            </div>

            {pendingInputPrompt ? (
              <form
                onSubmit={handleLiveInputSubmit}
                className="flex items-center gap-2 border-t border-amber-500/40 bg-amber-500/10 px-3 py-2"
              >
                <span className="shrink-0 font-semibold text-amber-700 dark:text-amber-300">
                  {pendingInputPrompt.prompt || 'stdin:'}
                </span>
                <input
                  ref={promptInputRef}
                  value={liveInputVal}
                  onChange={(e) => setLiveInputVal(e.target.value)}
                  placeholder="Type input and press Enter..."
                  aria-label="Python interactive stdin"
                  className="min-w-0 flex-1 rounded border border-amber-500/40 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:bg-[#050B16] dark:text-[#F1F5F9]"
                />
                <button
                  type="submit"
                  className="flex shrink-0 items-center gap-1 rounded bg-cyan-600 px-3 py-1 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <Send className="h-3 w-3" />
                  <span>Send</span>
                </button>
              </form>
            ) : hasPythonContext ? (
              <form
                onSubmit={handlePyReplSubmit}
                className="flex items-center border-t border-slate-200 px-2.5 py-1.5 dark:border-[#1E2D45]"
              >
                <span className="mr-2 font-semibold text-cyan-600 dark:text-cyan-400">&gt;&gt;&gt;</span>
                <input
                  value={pyReplInput}
                  onChange={(e) => setPyReplInput(e.target.value)}
                  placeholder="Evaluate Python expression in persistent session (e.g. x, len(items), dir())..."
                  aria-label="Python interactive REPL input"
                  className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-[#718096]"
                />
              </form>
            ) : null}
          </div>
        )}

        {/* Keep LinuxTerminalPanel mounted when opened/Python project so active PTY & SSE output survive tab switches */}
        {(bottomTab === 'linux-terminal' || hasPythonContext) && (
          <div className={bottomTab === 'linux-terminal' ? 'h-full' : 'hidden'}>
            <LinuxTerminalPanel />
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

        {bottomTab === 'history' && (
          <div className="p-2">
            {executionHistory.length === 0 ? (
              <p className="p-2 text-slate-400 dark:text-[#718096]">
                Execution runs for Python, JavaScript, TypeScript, and Web Previews will appear here with duration and output summary.
              </p>
            ) : (
              <div className="space-y-1.5">
                {executionHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                            item.status === 'success'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                              : item.status === 'timeout'
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                          }`}
                        >
                          {item.status}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                          {item.filePath}
                        </span>
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700 dark:bg-[#101D30] dark:text-[#A8B6C8]">
                          {item.runtime}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-slate-600 dark:text-[#A8B6C8]">
                        {item.outputPreview}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-[11px] text-slate-500 dark:text-[#718096]">
                      <span className="tabular-nums">{item.durationMs} ms</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(item.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
