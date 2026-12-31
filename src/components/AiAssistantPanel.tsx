import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  AI_ERROR_LABELS,
  AiClientError,
  fetchAiStatus,
  requestAiAssist,
  type AiAssistResult,
  type AiErrorCategory,
  type AiProviderId,
  type AiStatusResponse,
} from '../lib/aiClient';
import { useIdeStore } from '../store/useIdeStore';
import { AiKeySettings } from './AiKeySettings';
import { getPersonalAiKey, hasPersonalAiKey, resolvePersonalAiProvider } from '../lib/aiKeyStore';

type AiActionId =
  | 'generate'
  | 'generate-python'
  | 'explain'
  | 'debug-python'
  | 'bugs'
  | 'fix'
  | 'optimize'
  | 'tests'
  | 'explain-error'
  | 'docs'
  | 'refactor'
  | 'component';

const AI_ACTIONS: Array<{ id: AiActionId; label: string; defaultPrompt: string }> = [
  { id: 'generate', label: 'Generate Code', defaultPrompt: 'Generate clean code for: ' },
  { id: 'generate-python', label: 'Generate Python', defaultPrompt: 'Write a clean Python 3 script for: ' },
  { id: 'explain', label: 'Explain Code', defaultPrompt: 'Explain how this code works and highlight key logic.' },
  { id: 'debug-python', label: 'Debug Python', defaultPrompt: 'Analyze this Python code and traceback, explain the root cause, and provide fixed code.' },
  { id: 'bugs', label: 'Detect Bugs', defaultPrompt: 'Inspect this file for bugs, edge cases, and security issues.' },
  { id: 'fix', label: 'Fix Code', defaultPrompt: 'Fix any bugs or issues in this file and return corrected code.' },
  { id: 'optimize', label: 'Optimize', defaultPrompt: 'Optimize performance and memory efficiency in this file.' },
  { id: 'tests', label: 'Test Cases', defaultPrompt: 'Write unit tests covering normal and edge cases for this file.' },
  { id: 'explain-error', label: 'Explain Error', defaultPrompt: 'Explain the current compiler or runtime error in simple language and how to fix it.' },
  { id: 'docs', label: 'Generate Docs', defaultPrompt: 'Generate concise documentation and Python docstrings for this file.' },
  { id: 'refactor', label: 'Refactor', defaultPrompt: 'Refactor this Python code for clarity and maintainability.' },
  { id: 'component', label: 'UI Component', defaultPrompt: 'Create a responsive, accessible coding-related developer UI component for: ' },
];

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
  const [provider, setProvider] = useState<AiProviderId>('auto');
  const [action, setAction] = useState<AiActionId>(initialAction || 'explain');
  const [prompt, setPrompt] = useState(() => {
    const found = initialAction ? AI_ACTIONS.find((a) => a.id === initialAction) : null;
    return found ? found.defaultPrompt : 'Explain how this code works and highlight key logic.';
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ category: AiErrorCategory; message: string; requestId?: string } | null>(null);
  const [result, setResult] = useState<AiAssistResult | null>(null);
  const [appliedMessage, setAppliedMessage] = useState<string | null>(null);
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showDiff, setShowDiff] = useState(true);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!initialAction) return;
    const valid = AI_ACTIONS.find((a) => a.id === initialAction);
    if (!valid) return;
    setAction(valid.id);
    setPrompt(valid.defaultPrompt);
  }, [initialAction]);

  useEffect(() => {
    const controller = new AbortController();
    fetchAiStatus(controller.signal)
      .then((data) => setStatus(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus({ configured: false, provider: 'gemini', model: 'unavailable' });
        }
      });
    return () => {
      controller.abort();
      abortRef.current?.abort();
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

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setResult(null);
    setAppliedMessage(null);
    setRejectedMessage(null);

    const selection = editorCommands.getSelection?.();
    const codeContext = selection && selection.trim().length > 0 ? selection : activeFile?.content;
    const projectFiles = activeProject?.files.slice(0, 6).map((f) => ({
      path: f.path,
      language: f.language,
      content: f.content.slice(0, 2000),
    }));

    const personalProvider = resolvePersonalAiProvider(provider);
    const personalApiKey = getPersonalAiKey(personalProvider);

    try {
      const data = await requestAiAssist(
        {
          action,
          prompt: prompt.trim(),
          code: codeContext,
          language: activeFile?.language || 'python',
          fileName: activeFile?.path,
          errorMessage: latestError,
          provider: personalProvider,
          projectFiles,
        },
        { signal: controller.signal, apiKey: personalApiKey }
      );
      setResult(data);
      setShowDiff(true);
    } catch (err) {
      if (controller.signal.aborted && err instanceof AiClientError && err.message === 'AI request cancelled.') {
        return;
      }
      if (err instanceof AiClientError) {
        setError({ category: err.category, message: err.message, requestId: err.requestId });
      } else {
        setError({
          category: 'NETWORK_ERROR',
          message: 'Unable to reach the server AI endpoint. Check your connection and deployment.',
        });
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleApplySuggestion = () => {
    if (!result?.suggestedCode || !activeFile) return;
    updateFileContent(activeFile.path, result.suggestedCode);
    setAppliedMessage(`Applied approved changes to ${activeFile.name}.`);
    setRejectedMessage(null);
  };

  const handleRejectSuggestion = () => {
    setResult((prev) => (prev ? { ...prev, suggestedCode: undefined } : null));
    setRejectedMessage(
      activeFile
        ? `Changes rejected. Original ${activeFile.name} was preserved without modification.`
        : 'Proposed changes rejected.'
    );
    setAppliedMessage(null);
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
              · {status.configured ? `${status.provider} (${status.model})` : (['gemini', 'deepseek', 'openai'] as const).some(hasPersonalAiKey) ? 'Personal key ready' : 'Not configured'}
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
        {status && !status.configured && !(['gemini', 'deepseek', 'openai'] as const).some(hasPersonalAiKey) && (
          <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
            Add a personal key below or configure a server-side provider key. Your personal key is used only for this request; local Python execution continues to work without AI.
          </div>
        )}

        <AiKeySettings />

        {/* Context Banner */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-[#A8B6C8]">
          <div className="flex flex-wrap items-center gap-2">
            <span>Context:</span>
            <span className="font-mono text-slate-900 dark:text-[#F1F5F9]">
              {activeFile ? activeFile.path : 'No active file'}
            </span>
            {latestError && (
              <span className="text-rose-600 dark:text-rose-400">· Error attached</span>
            )}
          </div>
          <select
            aria-label="AI Provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value as AiProviderId)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#A8B6C8]"
          >
            <option value="auto">Auto ({status?.provider || 'default'})</option>
            <option value="gemini">Google Gemini</option>
            <option value="deepseek">DeepSeek</option>
            <option value="openai">OpenAI-Compatible</option>
          </select>
        </div>

        {/* Python-Focused Action Grid */}
        <div className={`mb-3 grid gap-1.5 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-4'}`}>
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

        {/* Prompt Form */}
        <form onSubmit={handleSubmit} className="space-y-2">
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe what Python code to generate, explain, debug, optimize, or refactor..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9] dark:placeholder:text-[#718096]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-[#718096]">
              Changes require your approval before modifying files.
            </span>
            <div className="flex items-center gap-2">
              {loading && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={loading || !prompt.trim()}
                className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                <span>{loading ? 'Analyzing...' : 'Ask AI'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Categorized Error Display */}
        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-0.5">
              <div className="font-semibold">{AI_ERROR_LABELS[error.category]}</div>
              <div>{error.message}</div>
              {error.requestId && (
                <div className="font-mono text-[10px] opacity-75">Ref: {error.requestId}</div>
              )}
            </div>
          </div>
        )}

        {appliedMessage && (
          <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            {appliedMessage}
          </div>
        )}

        {rejectedMessage && (
          <div className="mt-4 rounded-lg border border-slate-300 bg-slate-100 p-3 text-xs text-slate-700 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#A8B6C8]">
            {rejectedMessage}
          </div>
        )}

        {/* Result & Diff Inspection */}
        {result && (
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-[#1E2D45]">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {result.summary}
                </div>
                <span className="font-mono text-[10px] text-slate-500 dark:text-[#718096]">
                  {result.provider} · {result.model}
                </span>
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

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      className="flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#F1F5F9]"
                    >
                      {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRejectSuggestion}
                      className="flex items-center gap-1 rounded border border-rose-500/40 px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                    >
                      <X className="h-3 w-3" />
                      <span>Reject</span>
                    </button>

                    {activeFile && (
                      <button
                        type="button"
                        onClick={handleApplySuggestion}
                        disabled={Boolean(appliedMessage)}
                        className="flex items-center gap-1 rounded bg-cyan-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-cyan-500 disabled:bg-emerald-600"
                      >
                        <Check className="h-3 w-3" />
                        <span>{appliedMessage ? 'Applied' : `Approve & Apply to ${activeFile.name}`}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-72 overflow-auto p-2.5 font-mono text-[11px] leading-relaxed">
                  {showDiff && activeFile ? (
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
