import React, { useEffect, useRef, useState } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  bracketMatching,
  defaultHighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { closeBrackets } from '@codemirror/autocomplete';
import { oneDark } from '@codemirror/theme-one-dark';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  evaluateAcademyTestCases,
  runAcademyCode,
  type AcademyRunResult,
  type AcademyTestCaseOutcome,
} from '../../lib/academy/runtimeRunner';
import { getCodeMirrorLanguageExtension } from '../../lib/languages';
import { useIdeStore } from '../../store/useIdeStore';
import type { AcademyLanguageId, AcademyTestCase } from '../../types/academy';
import type { ProjectFile } from '../../types/ide';
import { FileTypeBadge } from '../FileTypeBadge';

const cmDarkTheme = [
  oneDark,
  EditorView.theme(
    {
      '&': { backgroundColor: '#050B16', color: '#F1F5F9', fontSize: '13px' },
      '.cm-gutters': {
        backgroundColor: '#070F1E',
        color: '#64748B',
        borderRight: '1px solid #16233A',
      },
      '.cm-activeLineGutter': { backgroundColor: '#0F1C31', color: '#22D3EE' },
      '.cm-activeLine': { backgroundColor: 'rgba(34, 211, 238, 0.05)' },
      '.cm-cursor': { borderLeftColor: '#22D3EE' },
    },
    { dark: true }
  ),
];

const cmLightTheme = [
  syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
  EditorView.theme(
    {
      '&': { backgroundColor: '#FFFFFF', color: '#0F172A', fontSize: '13px' },
      '.cm-gutters': {
        backgroundColor: '#F8FAFC',
        color: '#64748B',
        borderRight: '1px solid #E2E8F0',
      },
      '.cm-activeLineGutter': { backgroundColor: '#EFF6FF', color: '#0891B2' },
      '.cm-activeLine': { backgroundColor: 'rgba(8, 145, 178, 0.05)' },
      '.cm-cursor': { borderLeftColor: '#0891B2' },
    },
    { dark: false }
  ),
];

interface EmbeddedLearningEditorProps {
  languageId: AcademyLanguageId;
  fileName: string;
  initialCode: string;
  initialStdin?: string;
  testCases?: AcademyTestCase[];
  title?: string;
  heightClass?: string;
  onCodeChange?: (nextCode: string) => void;
  onTestsPassed?: () => void;
  onAskTutorWithError?: (code: string, errorText: string) => void;
  onOpenInIdeDone?: () => void;
}

export const EmbeddedLearningEditor: React.FC<EmbeddedLearningEditorProps> = ({
  languageId,
  fileName,
  initialCode,
  initialStdin = '',
  testCases,
  title,
  heightClass = 'h-60',
  onCodeChange,
  onTestsPassed,
  onAskTutorWithError,
  onOpenInIdeDone,
}) => {
  const theme = useIdeStore((s) => s.settings.theme);
  const createImportedProject = useIdeStore((s) => s.createImportedProject);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);

  const [code, setCode] = useState(initialCode);
  const [stdinText, setStdinText] = useState(initialStdin);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [runResult, setRunResult] = useState<AcademyRunResult | null>(null);
  const [testOutcomes, setTestOutcomes] = useState<AcademyTestCaseOutcome[] | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langComp = useRef(new Compartment());
  const themeComp = useRef(new Compartment());
  const onCodeChangeRef = useRef(onCodeChange);
  onCodeChangeRef.current = onCodeChange;

  useEffect(() => {
    setCode(initialCode);
    setStdinText(initialStdin);
    setRunResult(null);
    setTestOutcomes(null);
    const view = viewRef.current;
    if (view && view.state.doc.toString() !== initialCode) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: initialCode },
      });
    }
  }, [initialCode, initialStdin, fileName, languageId]);

  useEffect(() => {
    if (!mountRef.current) return;
    const state = EditorState.create({
      doc: code,
      extensions: [
        lineNumbers(),
        history(),
        bracketMatching(),
        closeBrackets(),
        indentOnInput(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        langComp.current.of(getCodeMirrorLanguageExtension(languageId)),
        themeComp.current.of(theme === 'dark' ? cmDarkTheme : cmLightTheme),
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const next = update.state.doc.toString();
            setCode(next);
            onCodeChangeRef.current?.(next);
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: mountRef.current });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: [
        langComp.current.reconfigure(getCodeMirrorLanguageExtension(languageId)),
        themeComp.current.reconfigure(theme === 'dark' ? cmDarkTheme : cmLightTheme),
      ],
    });
  }, [languageId, theme]);

  const handleRun = async () => {
    setRunning(true);
    setTestOutcomes(null);
    try {
      const result = await runAcademyCode(languageId, code, fileName, stdinText);
      setRunResult(result);
      if (testCases && testCases.length > 0) {
        const outcomes = evaluateAcademyTestCases(code, result, testCases);
        setTestOutcomes(outcomes);
        const runnableOutcomes = outcomes.filter((o) => !o.skippedRuntime);
        if (runnableOutcomes.length > 0 && runnableOutcomes.every((o) => o.passed)) {
          onTestsPassed?.();
        }
      }
    } finally {
      setRunning(false);
    }
  };

  const handleReset = () => {
    setCode(initialCode);
    setStdinText(initialStdin);
    setRunResult(null);
    setTestOutcomes(null);
    onCodeChange?.(initialCode);
    const view = viewRef.current;
    if (view) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: initialCode },
      });
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure in constrained test DOM
    }
  };

  const handleOpenInIde = async () => {
    const now = Date.now();
    const projectFile: ProjectFile = {
      id: `ac_file_${now}`,
      name: fileName,
      path: fileName,
      content: code,
      language: languageId,
      updatedAt: now,
    };
    const extraFiles: ProjectFile[] =
      languageId === 'css'
        ? [
            {
              id: `ac_html_${now}`,
              name: 'index.html',
              path: 'index.html',
              language: 'html',
              updatedAt: now,
              content: `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <link rel="stylesheet" href="./${fileName}" />\n  </head>\n  <body>\n    <main class="card highlight-card box-card grid pricing bento">\n      <div class="tile plan featured badge"><h2>CodeLab CSS Sandbox</h2><p>Edit ${fileName} freely in the IDE!</p></div>\n    </main>\n  </body>\n</html>`,
            },
          ]
        : [];
    await createImportedProject(
      `Academy: ${fileName}`,
      [projectFile, ...extraFiles],
      []
    );
    setActiveSection('playground');
    onOpenInIdeDone?.();
  };

  const editorBody = (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#101D30]">
        <div className="flex min-w-0 items-center gap-2">
          <FileTypeBadge language={languageId} />
          <span className="truncate font-mono text-xs font-semibold text-slate-800 dark:text-[#F1F5F9]">
            {fileName}
          </span>
          {title && (
            <span className="hidden truncate text-xs text-slate-500 sm:inline dark:text-[#A8B6C8]">
              · {title}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleRun()}
            disabled={running}
            className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{running ? 'Running...' : languageId === 'html' || languageId === 'css' ? 'Render Preview' : 'Run Code'}</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            title="Reset code to starter"
            className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#091426]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            title="Copy code"
            className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#091426]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleOpenInIde()}
            title="Open this file inside full CodeLab IDE"
            className="flex min-h-[36px] items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 text-xs font-medium text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open in IDE</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-label={expanded ? 'Exit fullscreen editor' : 'Expand editor'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#091426]"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* CodeMirror Surface */}
      <div
        ref={mountRef}
        className={`${expanded ? 'h-[45vh]' : heightClass} overflow-auto border-b border-slate-200 dark:border-[#1E2D45]`}
      />

      {/* Optional stdin input for console languages */}
      {(languageId === 'python' ||
        languageId === 'c' ||
        languageId === 'cpp' ||
        languageId === 'java') && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 dark:border-[#1E2D45] dark:bg-[#050B16]">
          <label
            htmlFor={`stdin-${fileName}`}
            className="font-mono text-[11px] font-medium text-slate-500 dark:text-[#718096]"
          >
            Program Input (stdin):
          </label>
          <input
            id={`stdin-${fileName}`}
            type="text"
            value={stdinText}
            onChange={(e) => setStdinText(e.target.value)}
            placeholder="Optional input lines (use \\n or space)..."
            className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-800 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#F1F5F9]"
          />
        </div>
      )}

      {/* Output / Preview / Limitation Area */}
      {runResult && (
        <div className="space-y-2.5 bg-slate-50 p-3 dark:bg-[#050B16]">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#A8B6C8]">
            <span>
              Runtime: <strong className="text-slate-800 dark:text-[#F1F5F9]">{runResult.runtimeLabel}</strong>
              {' · '}
              <span className="tabular-nums">{runResult.durationMs} ms</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setRunResult(null);
                setTestOutcomes(null);
              }}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-[#F1F5F9]"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          </div>

          {runResult.unavailableReason && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Live Execution Sandbox Notice</p>
                  <p className="mt-0.5 leading-relaxed">{runResult.unavailableReason}</p>
                </div>
              </div>
            </div>
          )}

          {runResult.previewSrcDoc && (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#1E2D45]">
              <iframe
                title={`Preview ${fileName}`}
                sandbox="allow-scripts"
                srcDoc={runResult.previewSrcDoc}
                className="h-56 w-full bg-white"
              />
            </div>
          )}

          {runResult.stdout && (
            <pre className="max-h-44 overflow-auto rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs leading-relaxed text-slate-800 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-emerald-300">
              {runResult.stdout}
            </pre>
          )}

          {runResult.stderr && (
            <div className="space-y-2 rounded-lg border border-rose-500/35 bg-rose-500/10 p-2.5">
              <pre className="max-h-36 overflow-auto font-mono text-xs text-rose-700 dark:text-rose-300">
                {runResult.stderr}
              </pre>
              {onAskTutorWithError && (
                <button
                  type="button"
                  onClick={() => onAskTutorWithError(code, runResult.stderr)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-xs font-medium text-cyan-800 hover:bg-cyan-500/25 dark:text-cyan-200"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Ask AI Tutor to Explain This Error</span>
                </button>
              )}
            </div>
          )}

          {testOutcomes && testOutcomes.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-[#1E2D45] dark:bg-[#091426]">
              <div className="text-xs font-semibold text-slate-700 dark:text-[#F1F5F9]">
                Exercise Checks
              </div>
              {testOutcomes.map((tc) => (
                <div key={tc.id} className="flex items-start gap-2 text-xs">
                  {tc.passed ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <AlertCircle
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        tc.skippedRuntime ? 'text-amber-400' : 'text-rose-500'
                      }`}
                    />
                  )}
                  <div className="min-w-0">
                    <span className="font-medium text-slate-800 dark:text-[#F1F5F9]">{tc.label}</span>
                    <span className="ml-1.5 text-slate-500 dark:text-[#A8B6C8]">— {tc.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
        <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto">{editorBody}</div>
      </div>
    );
  }

  return editorBody;
};
