import React, { useEffect, useMemo, useState } from 'react';
import { diffLines } from 'diff';
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { copyToClipboard } from '../lib/clipboard';
import { useIdeStore } from '../store/useIdeStore';

type AiActionId =
  | 'generate'
  | 'generate-python'
  | 'explain'
  | 'bugs'
  | 'debug-python'
  | 'fix'
  | 'refactor'
  | 'optimize'
  | 'convert'
  | 'component'
  | 'explain-error'
  | 'tests'
  | 'docs';

const AI_ACTIONS: Array<{ id: AiActionId; label: string; defaultPrompt: string }> = [
  { id: 'generate', label: 'Generate Code', defaultPrompt: 'Generate code for: ' },
  { id: 'generate-python', label: 'Generate Python', defaultPrompt: 'Write a clean Python 3 script for: ' },
  { id: 'explain', label: 'Explain Code', defaultPrompt: 'Explain how this code works and highlight key logic.' },
  { id: 'debug-python', label: 'Debug Python', defaultPrompt: 'Analyze this Python code and traceback, explain the root cause, and provide fixed code.' },
  { id: 'bugs', label: 'Detect Bugs', defaultPrompt: 'Inspect this file for bugs, edge cases, and security issues.' },
  { id: 'fix', label: 'Fix Code', defaultPrompt: 'Fix any bugs or issues in this file and return corrected code.' },
  { id: 'optimize', label: 'Optimize', defaultPrompt: 'Optimize performance and memory efficiency in this file.' },
  { id: 'convert', label: 'Convert Language', defaultPrompt: 'Convert this file cleanly to the target language while preserving behavior.' },
  { id: 'tests', label: 'Test Cases', defaultPrompt: 'Write unit tests covering normal and edge cases for this file.' },
  { id: 'explain-error', label: 'Explain Error', defaultPrompt: 'Explain the current compiler or runtime error in simple language and how to fix it.' },
  { id: 'docs', label: 'Generate Docs', defaultPrompt: 'Generate concise documentation and JSDoc/docstrings for this file.' },
  { id: 'refactor', label: 'Refactor', defaultPrompt: 'Refactor this code for clarity and maintainability.' },
  { id: 'component', label: 'UI Component', defaultPrompt: 'Create a responsive, accessible HTML and CSS component for: ' },
];

const CONVERT_TARGET_LANGUAGES = [
  'Python',
  'TypeScript',
  'JavaScript',
  'React TSX',
  'Go',
  'Rust',
  'Java',
  'C++',
  'SQL',
];

interface AiStatusResponse {
  configured: boolean;
  provider: string;
  model: string;
}

interface AiAssistResult {
  summary: string;
  explanation: string;
  suggestedCode?: string;
  notes?: string[];
  model: string;
  provider: string;
}

interface AiAssistantPanelProps {
  compact?: boolean;
  initialAction?: AiActionId;
  onClose?: () => void;
}

export const AiAssistantPanel: React.FC<AiAssistantPanelProps> = ({
  compact = false,
  initialAction,
  onClose,
}) => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const consoleEntries = useIdeStore((s) => s.consoleEntries);
  const outputEntries = useIdeStore((s) => s.outputEntries);
  const problems = useIdeStore((s) => s.problems);
  const previewError = useIdeStore((s) => s.previewError);
  const editorCommands = useIdeStore((s) => s.editorCommands);
  const updateFileContent = useIdeStore((s) => s.updateFileContent);

  const activeFile = activeProject?.files.find((f) => f.path === activeProject.activeFilePath);

  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [action, setAction] = useState<AiActionId>(initialAction || 'explain');
  const [targetLanguage, setTargetLanguage] = useState<string>('Python');
  const [prompt, setPrompt] = useState(() => {
    const found = initialAction ? AI_ACTIONS.find((a) => a.id === initialAction) : null;
    return found ? found.defaultPrompt : 'Explain how this code works and highlight key logic.';
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiAssistResult | null>(null);
  const [applied, setApplied] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showDiff, setShowDiff] = useState(true);

  useEffect(() => {
    if (!initialAction) return;
    setAction(initialAction);
    const meta = AI_ACTIONS.find((a) => a.id === initialAction);
    if (meta) setPrompt(meta.defaultPrompt);
  }, [initialAction]);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AiStatusResponse | null) => {
        if (active && data) setStatus(data);
      })
      .catch(() => {
        if (active) setStatus({ configured: false, provider: 'gemini', model: 'unavailable' });
      });
    return () => {
      active = false;
    };
  }, []);

  const latestError = useMemo(() => {
    if (previewError) return previewError;
    const errOutput = [...outputEntries]
      .reverse()
      .find((o) => o.stream === 'error' || o.stream === 'stderr');
    if (errOutput) return errOutput.text;
    const errConsole = [...consoleEntries].reverse().find((c) => c.level === 'error');
    if (errConsole) return errConsole.args.join(' ');
    const errProb = problems.find((p) => p.severity === 'error');
    if (errProb) return `${errProb.filePath}:${errProb.line} - ${errProb.message}`;
    return undefined;
  }, [previewError, outputEntries, consoleEntries, problems]);

  const diffPreview = useMemo(() => {
    if (!result?.suggestedCode || !activeFile) return [];
    return diffLines(activeFile.content, result.suggestedCode);
  }, [result?.suggestedCode, activeFile]);

  const handleActionSelect = (id: AiActionId) => {
    setAction(id);
    const meta = AI_ACTIONS.find((a) => a.id === id);
    if (meta) setPrompt(meta.defaultPrompt);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;

    setLoading(true);
    setError(null);
    setResult(null);
    setApplied(false);

    const selection = editorCommands.getSelection?.();
    const codeContext = selection && selection.trim().length > 0 ? selection : activeFile?.content;

    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          prompt: prompt.trim(),
          code: codeContext,
          language: activeFile?.language,
          targetLanguage: action === 'convert' ? targetLanguage : undefined,
          fileName: activeFile?.path,
          errorMessage: latestError,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'AI request failed.');
      } else {
        setResult(data as AiAssistResult);
      }
    } catch {
      setError('Unable to reach the server AI endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const handleApplySuggestion = () => {
    if (!result?.suggestedCode || !activeFile) return;
    updateFileContent(activeFile.path, result.suggestedCode);
    setApplied(true);
  };

  const handleCopyCode = async () => {
    if (!result?.suggestedCode) return;
    const ok = await copyToClipboard(result.suggestedCode);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="flex h-full flex-col bg-white dark:bg-[#091426]">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-[#1E2D45]">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">AI Assistant</h2>
          {status && (
            <span className="text-xs text-slate-500 dark:text-[#718096]">
              · {status.configured ? status.model : 'Not configured'}
            </span>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Assistant"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {status && !status.configured && (
          <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
            AI assistance requires a server-side <code className="font-mono">GEMINI_API_KEY</code> secret. All local editing, live web preview, Python WASM execution, and developer tools continue to operate normally without it.
          </div>
        )}

        {/* Context Banner */}
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-[#A8B6C8]">
          <span>Context:</span>
          <span className="font-mono text-slate-900 dark:text-[#F1F5F9]">
            {activeFile ? activeFile.path : 'No active file'}
          </span>
          {latestError && (
            <span className="text-rose-600 dark:text-rose-400">· Error attached</span>
          )}
        </div>

        {/* Action Grid */}
        <div className={`mb-3 grid gap-1.5 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-5'}`}>
          {AI_ACTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleActionSelect(item.id)}
              className={`rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                action === item.id
                  ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#A8B6C8] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {action === 'convert' && (
          <div className="mb-3 flex items-center gap-2 text-xs">
            <label htmlFor="ai-target-lang" className="font-medium text-slate-700 dark:text-[#A8B6C8]">
              Target Language:
            </label>
            <select
              id="ai-target-lang"
              value={targetLanguage}
              onChange={(e) => setTargetLanguage(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#F1F5F9]"
            >
              {CONVERT_TARGET_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Prompt Form */}
        <form onSubmit={handleSubmit} className="space-y-2">
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe what you want to generate, debug, optimize, or convert..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9] dark:placeholder:text-[#718096]"
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-500 dark:text-[#718096]">
              Changes require your approval before modifying files.
            </span>
            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              <span>{loading ? 'Analyzing...' : 'Ask AI'}</span>
            </button>
          </div>
        </form>

        {/* Error Display */}
        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Result & Diff Inspection */}
        {result && (
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-[#1E2D45]">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {result.summary}
              </div>
              <div className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-[#A8B6C8]">
                {result.explanation}
              </div>
              {result.notes && result.notes.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-[#A8B6C8]">
                  {result.notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              )}
            </div>

            {result.suggestedCode && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-[#1E2D45] dark:bg-[#050B16]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-[#1E2D45]">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                      Proposed Change
                    </span>
                    {activeFile && (
                      <button
                        type="button"
                        onClick={() => setShowDiff((d) => !d)}
                        className="text-cyan-600 underline dark:text-cyan-400"
                      >
                        {showDiff ? 'View Full Code' : 'Inspect Diff'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      className="flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#F1F5F9]"
                    >
                      {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>

                    {activeFile && action !== 'convert' && (
                      <button
                        type="button"
                        onClick={handleApplySuggestion}
                        disabled={applied}
                        className="flex items-center gap-1 rounded bg-cyan-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-cyan-500 disabled:bg-emerald-600"
                      >
                        <Check className="h-3 w-3" />
                        <span>{applied ? 'Applied' : `Apply to ${activeFile.name}`}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-72 overflow-auto p-2.5 font-mono text-[11px] leading-relaxed">
                  {showDiff && activeFile && action !== 'convert' ? (
                    diffPreview.map((part, idx) => (
                      <pre
                        key={idx}
                        className={`whitespace-pre-wrap break-all px-1.5 ${
                          part.added
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : part.removed
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'text-slate-600 dark:text-[#A8B6C8]'
                        }`}
                      >
                        {part.added ? '+ ' : part.removed ? '- ' : '  '}
                        {part.value}
                      </pre>
                    ))
                  ) : (
                    <pre className="whitespace-pre-wrap break-all text-slate-800 dark:text-[#F1F5F9]">
                      {result.suggestedCode}
                    </pre>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
