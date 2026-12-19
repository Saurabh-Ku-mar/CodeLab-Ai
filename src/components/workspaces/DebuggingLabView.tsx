import React, { useMemo, useState } from 'react';
import { AlertCircle, Bug, CheckCircle2, Play, Sparkles, Wrench } from 'lucide-react';
import { runPyodideOnce } from '../../lib/academy/runtimeRunner';
import { AI_ERROR_LABELS, AiClientError, requestAiAssist } from '../../lib/aiClient';
import { parsePythonTraceback } from '../../lib/pythonQuality';

interface BugSample {
  id: string;
  label: string;
  category: string;
  buggyCode: string;
  fixedCode: string;
}

const BUG_SAMPLES: BugSample[] = [
  {
    id: 'syntax',
    label: 'Missing Colon (SyntaxError)',
    category: 'Syntax',
    buggyCode: 'age = 20\nif age >= 18\n    print("Adult")',
    fixedCode: 'age = 20\nif age >= 18:\n    print("Adult")',
  },
  {
    id: 'name',
    label: 'Typo Variable (NameError)',
    category: 'Name',
    buggyCode: 'total_price = 150\nprint(totl_price)',
    fixedCode: 'total_price = 150\nprint(total_price)',
  },
  {
    id: 'type',
    label: 'String + Int (TypeError)',
    category: 'Type',
    buggyCode: 'score = 95\nprint("Score: " + score)',
    fixedCode: 'score = 95\nprint(f"Score: {score}")',
  },
  {
    id: 'value',
    label: 'Bad int() Cast (ValueError)',
    category: 'Value',
    buggyCode: 'raw = "42px"\nprint(int(raw))',
    fixedCode: 'raw = "42px"\ndigits = "".join(ch for ch in raw if ch.isdigit())\nprint(int(digits))',
  },
  {
    id: 'indent',
    label: 'Broken Block (IndentationError)',
    category: 'Indentation',
    buggyCode: 'def hello():\nprint("Hi")',
    fixedCode: 'def hello():\n    print("Hi")\nhello()',
  },
  {
    id: 'runtime',
    label: 'Missing Dict Key (KeyError)',
    category: 'Runtime',
    buggyCode: 'user = {"name": "Asha"}\nprint(user["email"])',
    fixedCode: 'user = {"name": "Asha"}\nprint(user.get("email", "not provided"))',
  },
];

export const DebuggingLabView: React.FC = () => {
  const [selected, setSelected] = useState<BugSample>(BUG_SAMPLES[0]);
  const [code, setCode] = useState(BUG_SAMPLES[0].buggyCode);
  const [traceback, setTraceback] = useState('');
  const [stdout, setStdout] = useState('');
  const [running, setRunning] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const parsed = useMemo(() => (traceback ? parsePythonTraceback(traceback) : null), [traceback]);

  const runCode = async () => {
    setRunning(true);
    setStdout('');
    setTraceback('');
    setAiReply(null);
    try {
      const res = await runPyodideOnce(code, 'debug_lab.py');
      setStdout(res.stdout);
      setTraceback(res.stderr);
    } finally {
      setRunning(false);
    }
  };

  const askAiDebug = async () => {
    setAiLoading(true);
    setAiReply(null);
    try {
      const data = await requestAiAssist({
        action: 'debug-python',
        prompt: `Explain and fix this Python error.\nTraceback:\n${traceback || 'Analyze this code for bugs.'}`,
        code,
        language: 'python',
        fileName: 'debug_lab.py',
        errorMessage: traceback || undefined,
      });
      const parts = [
        `${data.summary} (${data.provider} · ${data.model})`,
        data.explanation,
        data.suggestedCode ? `\nProposed fix:\n${data.suggestedCode}` : '',
      ].filter(Boolean);
      setAiReply(parts.join('\n\n'));
    } catch (err) {
      if (err instanceof AiClientError) {
        setAiReply(`${AI_ERROR_LABELS[err.category]}: ${err.message}`);
      } else {
        setAiReply('Network error reaching /api/ai/assist. Local traceback analyzer remains available.');
      }
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 pb-20 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
            <Bug className="h-5 w-5 text-cyan-500" />
            <span>Python Debugging Lab</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
            Run buggy Python code in Pyodide, inspect parsed tracebacks, compare before/after fixes, and request AI debugging.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowDiff((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#A8B6C8]"
        >
          <Wrench className="h-3.5 w-3.5 text-teal-400" />
          <span>{showDiff ? 'Hide Before/After' : 'Show Before/After Fix'}</span>
        </button>
      </header>

      {/* Bug presets */}
      <div className="flex flex-wrap gap-1.5">
        {BUG_SAMPLES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setSelected(s);
              setCode(s.buggyCode);
              setTraceback('');
              setStdout('');
              setAiReply(null);
            }}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              selected.id === s.id
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                : 'border-slate-200 bg-white text-slate-600 hover:border-cyan-500/40 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-300'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Editor */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-white">
              Python Code ({selected.category} Error Case)
            </span>
            <button
              type="button"
              onClick={() => setCode(selected.fixedCode)}
              className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Apply Sample Fix
            </button>
          </div>
          <textarea
            rows={10}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-100"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={running}
              onClick={() => void runCode()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{running ? 'Running...' : 'Run & Analyze Traceback'}</span>
            </button>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void askAiDebug()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{aiLoading ? 'Analyzing...' : 'AI Debug Assist'}</span>
            </button>
          </div>
        </section>

        {/* Analyzer Output */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="text-xs font-bold text-slate-800 dark:text-white">
            Traceback Analyzer
          </h2>

          {stdout && !traceback && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200">
              <div className="mb-1 flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                <span>Bug Fixed — Executed Cleanly!</span>
              </div>
              <pre className="font-mono whitespace-pre-wrap">{stdout}</pre>
            </div>
          )}

          {traceback && (
            <pre className="max-h-40 overflow-auto rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 font-mono text-[11px] text-rose-800 dark:text-rose-200">
              {traceback}
            </pre>
          )}

          {parsed && (
            <div className="space-y-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs">
              <div className="flex flex-wrap items-center gap-2 font-bold text-amber-800 dark:text-amber-200">
                <AlertCircle className="h-4 w-4" />
                <span>
                  {parsed.exceptionType} ({parsed.category})
                </span>
                {parsed.lineNumber && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[11px]">
                    Line {parsed.lineNumber}
                  </span>
                )}
              </div>
              <p className="text-slate-700 dark:text-slate-200">{parsed.explanation}</p>
              <ul className="list-disc space-y-1 pl-4 text-slate-700 dark:text-[#A8B6C8]">
                {parsed.suggestedFixes.map((fix, i) => (
                  <li key={i}>{fix}</li>
                ))}
              </ul>
            </div>
          )}

          {!stdout && !traceback && (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-[#1E2D45] dark:text-[#A8B6C8]">
              Click &ldquo;Run &amp; Analyze Traceback&rdquo; to execute the code in Pyodide and inspect the exact root cause.
            </div>
          )}

          {aiReply && (
            <div className="space-y-1 rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-3 text-xs">
              <div className="font-semibold text-cyan-800 dark:text-cyan-200">
                AI Suggestion (review before running)
              </div>
              <pre className="whitespace-pre-wrap font-sans leading-relaxed text-slate-800 dark:text-slate-100">
                {aiReply}
              </pre>
            </div>
          )}
        </section>
      </div>

      {showDiff && (
        <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div>
            <div className="mb-1.5 text-xs font-semibold text-rose-500">Before (Buggy)</div>
            <pre className="overflow-auto rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-xs text-rose-800 dark:text-rose-200">
              {selected.buggyCode}
            </pre>
          </div>
          <div>
            <div className="mb-1.5 text-xs font-semibold text-emerald-500">After (Fixed)</div>
            <pre className="overflow-auto rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 font-mono text-xs text-emerald-800 dark:text-emerald-200">
              {selected.fixedCode}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
};
