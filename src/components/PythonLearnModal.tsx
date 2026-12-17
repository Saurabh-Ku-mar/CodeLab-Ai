import React from 'react';
import { BookOpen, Code2, ExternalLink, Play, Sparkles, Terminal, X } from 'lucide-react';
import { useIdeStore } from '../store/useIdeStore';

interface PythonLearnModalProps {
  open: boolean;
  onClose: () => void;
  onRunPythonCode?: (filePath: string, code: string) => void;
}

interface PythonExercise {
  id: string;
  title: string;
  level: 'Beginner' | 'Intermediate';
  filePath: string;
  summary: string;
  code: string;
}

const PYTHON_EXERCISES: PythonExercise[] = [
  {
    id: 'ex-basics',
    title: '01. Variables, Lists & Comprehensions',
    level: 'Beginner',
    filePath: 'exercises/01_basics.py',
    summary: 'Practice string formatting, loops, and list comprehensions in a persistent session.',
    code: `# Exercise 1: Variables & List Comprehensions
scores = [84, 91, 76, 95, 88]
passing = [s for s in scores if s >= 85]

average = sum(scores) / len(scores)
print(f"Scores: {scores}")
print(f"Honors (>=85): {passing}")
print(f"Class average: {average:.2f}")
`,
  },
  {
    id: 'ex-input',
    title: '02. Interactive input() Temperature Converter',
    level: 'Beginner',
    filePath: 'exercises/02_interactive_input.py',
    summary: 'Prompts for live user input directly in the Output bar and calculates Celsius/Fahrenheit.',
    code: `# Exercise 2: Interactive input()
name = input("Your name: ")
raw_c = input("Temperature in Celsius (e.g. 25): ")
celsius = float(raw_c)
fahrenheit = (celsius * 9 / 5) + 32
print(f"Hello {name}! {celsius:.1f} C = {fahrenheit:.1f} F")
`,
  },
  {
    id: 'ex-functions',
    title: '03. Functions, Dictionaries & Frequency Counter',
    level: 'Beginner',
    filePath: 'exercises/03_word_frequency.py',
    summary: 'Build a reusable function that counts word occurrences cleanly.',
    code: `# Exercise 3: Functions & Dictionaries
def count_words(text: str) -> dict[str, int]:
    counts: dict[str, int] = {}
    for word in text.lower().split():
        cleaned = word.strip(".,!?;:")
        if cleaned:
            counts[cleaned] = counts.get(cleaned, 0) + 1
    return counts

sample = "Python makes data clear, readable Python code stays maintainable."
freq = count_words(sample)
for word, count in sorted(freq.items(), key=lambda kv: (-kv[1], kv[0])):
    print(f"{word:14s} -> {count}")
`,
  },
  {
    id: 'ex-numpy-chart',
    title: '04. Matplotlib Signal Visualization',
    level: 'Intermediate',
    filePath: 'exercises/04_matplotlib_plot.py',
    summary: 'Plot mathematical waves with NumPy and Matplotlib rendered inline as PNG.',
    code: `# Exercise 4: Matplotlib Inline Visualization
import math
import matplotlib.pyplot as plt

xs = [i * 0.1 for i in range(0, 64)]
ys = [math.sin(x) * math.exp(-0.08 * x) for x in xs]

fig, ax = plt.subplots(figsize=(6.4, 3.6))
ax.plot(xs, ys, color="#22D3EE", linewidth=2, label="Damped Sine Wave")
ax.axhline(0, color="#64748B", linewidth=0.8, linestyle="--")
ax.set_title("Oscillation Decay")
ax.set_xlabel("Time (s)")
ax.set_ylabel("Amplitude")
ax.legend()
plt.tight_layout()
print("Generated plot figure!")
`,
  },
];

const COMMON_ERROR_GUIDES = [
  {
    error: 'NameError: name "x" is not defined',
    meaning: 'You used a variable or function before assigning it, or misspelled its name.',
    tip: 'Check spelling/capitalization and verify the assignment runs before the line that reads it.',
  },
  {
    error: 'IndentationError: expected an indented block',
    meaning: 'Python groups blocks after def, if, for, or class using consistent spaces.',
    tip: 'Indent lines inside blocks by 4 spaces (or click Format in the editor toolbar).',
  },
  {
    error: 'TypeError: can only concatenate str (not "int") to str',
    meaning: 'You tried joining a string and a number directly with +.',
    tip: 'Use f-strings like f"Total: {count}" or convert with str(count).',
  },
  {
    error: 'ModuleNotFoundError: No module named "..."',
    meaning: 'The library is not yet loaded in the current Python runtime.',
    tip: 'Open Packages in the toolbar (Mode A Pyodide/micropip) or run pip install inside Mode B Linux Terminal.',
  },
];

const PYTHON_DOC_LINKS = [
  { label: 'Official Python 3 Tutorial', url: 'https://docs.python.org/3/tutorial/' },
  { label: 'Python Standard Library Reference', url: 'https://docs.python.org/3/library/' },
  { label: 'NumPy User Guide', url: 'https://numpy.org/doc/stable/user/' },
  { label: 'Matplotlib Plot Tutorials', url: 'https://matplotlib.org/stable/tutorials/index.html' },
];

export const PythonLearnModal: React.FC<PythonLearnModalProps> = ({
  open,
  onClose,
  onRunPythonCode,
}) => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const createFile = useIdeStore((s) => s.createFile);
  const updateFileContent = useIdeStore((s) => s.updateFileContent);
  const setActiveFile = useIdeStore((s) => s.setActiveFile);

  if (!open) return null;

  const handleOpenExercise = (ex: PythonExercise, autoRun: boolean) => {
    if (activeProject) {
      const existing = activeProject.files.find((f) => f.path === ex.filePath);
      if (existing) {
        updateFileContent(ex.filePath, ex.code);
        setActiveFile(ex.filePath);
      } else {
        createFile(ex.filePath, ex.code);
      }
      if (autoRun && onRunPythonCode) {
        onRunPythonCode(ex.filePath, ex.code);
      }
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Python Exercises and Quick Reference"
    >
      <div className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-[#1E2D45]">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Python Learning Studio &amp; Exercises
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Python Learning Studio"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 text-xs">
          {/* Mode Explainer */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#1E2D45] dark:bg-[#050B16]">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-[#F1F5F9]">
                <Code2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>Mode A: Browser Python (Pyodide)</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                Zero-setup Python 3 WebAssembly runtime inside your browser with persistent session variables, interactive <code className="font-mono">input()</code>, and Matplotlib charts.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#1E2D45] dark:bg-[#050B16]">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-[#F1F5F9]">
                <Terminal className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Mode B: Linux Sandbox (E2B)</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                Full Ubuntu Bash terminal, native C-extension packages via <code className="font-mono">pip</code>, and file sync inside an isolated cloud microVM (requires <code className="font-mono">E2B_API_KEY</code>).
              </p>
            </div>
          </div>

          {/* Interactive Beginner Exercises */}
          <section className="space-y-2.5">
            <h3 className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Interactive Starter Exercises
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {PYTHON_EXERCISES.map((ex) => (
                <div
                  key={ex.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 p-3.5 dark:border-[#1E2D45]"
                >
                  <div>
                    <div className="text-[11px] text-cyan-600 dark:text-cyan-400">
                      {ex.level} · <span className="font-mono">{ex.filePath}</span>
                    </div>
                    <h4 className="mt-1 font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {ex.title}
                    </h4>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                      {ex.summary}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenExercise(ex, false)}
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
                    >
                      Open File
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenExercise(ex, true)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-cyan-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-cyan-500"
                    >
                      <Play className="h-3 w-3" />
                      <span>Open &amp; Run</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Simple-Language Error Decoder */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-[#F1F5F9]">
              <Sparkles className="h-3.5 w-3.5 text-cyan-500" />
              <h3>Common Python Error Guide</h3>
            </div>
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-[#1E2D45] dark:border-[#1E2D45]">
              {COMMON_ERROR_GUIDES.map((g) => (
                <div key={g.error} className="p-3">
                  <div className="font-mono text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {g.error}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-700 dark:text-[#F1F5F9]">{g.meaning}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B6C8]">Fix: {g.tip}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Official Docs */}
          <section className="space-y-2">
            <h3 className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Official Documentation
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {PYTHON_DOC_LINKS.map((doc) => (
                <a
                  key={doc.url}
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-medium text-cyan-700 hover:bg-slate-50 dark:border-[#1E2D45] dark:text-cyan-300 dark:hover:bg-[#101D30]"
                >
                  <span>{doc.label}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
