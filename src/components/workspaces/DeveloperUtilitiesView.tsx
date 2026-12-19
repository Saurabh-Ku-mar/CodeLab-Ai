import React, { useMemo, useState } from 'react';
import { diffLines } from 'diff';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import {
  Check,
  Copy,
  FileCode2,
  FolderTree,
  GitCompare,
  Play,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import {
  generateProjectTree,
  generatePythonDocstrings,
  parseRequirementsTxt,
} from '../../lib/pythonQuality';
import { useIdeStore } from '../../store/useIdeStore';

type UtilTab =
  | 'json'
  | 'regex'
  | 'sql'
  | 'markdown'
  | 'diff'
  | 'snippets'
  | 'algo'
  | 'deps'
  | 'docstring'
  | 'tree';

const SNIPPETS: Array<{ title: string; tag: string; code: string }> = [
  {
    title: 'Safe Dict Lookup & Aggregation',
    tag: 'Dict',
    code: 'totals: dict[str, int] = {}\nfor key, value in pairs:\n    totals[key] = totals.get(key, 0) + value',
  },
  {
    title: 'Parameterized SQLite Query',
    tag: 'SQLite',
    code: 'rows = conn.execute(\n    "SELECT id, name FROM users WHERE email = ?",\n    (email,),\n).fetchall()',
  },
  {
    title: 'FastAPI Pydantic Route Blueprint',
    tag: 'FastAPI',
    code: 'from pydantic import BaseModel\n\nclass ItemIn(BaseModel):\n    title: str\n\n# @app.post("/items", status_code=201)\n# def create_item(body: ItemIn): return body.model_dump()',
  },
  {
    title: 'Structured Logging Setup',
    tag: 'Logging',
    code: 'import logging\nlogging.basicConfig(\n    level=logging.INFO,\n    format="%(asctime)s | %(levelname)s | %(message)s",\n)\nlogger = logging.getLogger(__name__)',
  },
  {
    title: 'Async Gather Concurrent Tasks',
    tag: 'asyncio',
    code: 'import asyncio\n\nasync def main():\n    results = await asyncio.gather(task_a(), task_b())\n    return results',
  },
  {
    title: 'Context Manager Timer',
    tag: 'Perf',
    code: 'from contextlib import contextmanager\nimport time\n\n@contextmanager\ndef timer(label: str):\n    start = time.perf_counter()\n    try:\n        yield\n    finally:\n        print(f"{label}: {(time.perf_counter() - start)*1000:.2f} ms")',
  },
];

function formatSql(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(
      /\b(SELECT|FROM|WHERE|JOIN|LEFT JOIN|RIGHT JOIN|INNER JOIN|GROUP BY|ORDER BY|HAVING|LIMIT|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|CREATE TABLE)\b/gi,
      '\n$1'
    )
    .trim();
}

const INITIAL_ARRAY = [38, 14, 52, 9, 27, 44, 19, 31];

export const DeveloperUtilitiesView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const [tab, setTab] = useState<UtilTab>('json');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // JSON
  const [jsonIn, setJsonIn] = useState('{"platform":"CodeLab AI","language":"Python","chapters":40}');
  const jsonOut = useMemo(() => {
    try {
      return { ok: true, text: JSON.stringify(JSON.parse(jsonIn), null, 2) };
    } catch (e) {
      return { ok: false, text: e instanceof Error ? e.message : 'Invalid JSON' };
    }
  }, [jsonIn]);

  // Regex
  const [regexPat, setRegexPat] = useState('#(\\w+)');
  const [regexText, setRegexText] = useState('Master #python, #sqlite3 and #fastapi in #codelab');
  const regexMatches = useMemo(() => {
    try {
      const re = new RegExp(regexPat, 'g');
      return { ok: true, items: Array.from(regexText.matchAll(re)).map((m) => m[0]) };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Invalid regex', items: [] };
    }
  }, [regexPat, regexText]);

  // SQL
  const [sqlIn, setSqlIn] = useState(
    'SELECT name, score FROM students WHERE score >= 80 ORDER BY score DESC LIMIT 10'
  );

  // Markdown
  const [mdIn, setMdIn] = useState(
    '# Python Project README\n\n- Run `main.py` in Pyodide\n- Test with `unittest`\n\n```python\nprint("Ready!")\n```'
  );
  const mdHtml = useMemo(() => {
    const raw = marked.parse(mdIn, { async: false }) as string;
    return DOMPurify.sanitize(raw);
  }, [mdIn]);

  // Diff
  const [diffA, setDiffA] = useState('def greet(name):\n    print("Hi " + name)\n');
  const [diffB, setDiffB] = useState('def greet(name: str) -> str:\n    return f"Hello, {name}!"\n');
  const diffResult = useMemo(() => diffLines(diffA, diffB), [diffA, diffB]);

  // Algo Visualizer
  const [arr, setArr] = useState<number[]>(INITIAL_ARRAY);
  const [algoStep, setAlgoStep] = useState({ i: 0, j: 0, done: false });

  const stepBubbleSort = () => {
    if (algoStep.done) return;
    const next = [...arr];
    let { i, j } = algoStep;
    if (next[j] > next[j + 1]) {
      [next[j], next[j + 1]] = [next[j + 1], next[j]];
      setArr(next);
    }
    j += 1;
    if (j >= next.length - i - 1) {
      j = 0;
      i += 1;
    }
    setAlgoStep({ i, j, done: i >= next.length - 1 });
  };

  // Deps
  const [depsIn, setDepsIn] = useState('fastapi>=0.115.0\nuvicorn==0.30.6\npydantic\npytest>=8.0');
  const depsParsed = useMemo(() => parseRequirementsTxt(depsIn), [depsIn]);

  // Docstring
  const [docIn, setDocIn] = useState(
    'def calculate_tax(amount: float, rate: float = 0.18) -> float:\n    return round(amount * rate, 2)\n'
  );
  const docOut = useMemo(() => generatePythonDocstrings(docIn), [docIn]);

  // Project Tree
  const defaultPaths =
    activeProject?.files.map((f) => f.path).join('\n') ||
    'main.py\nservice.py\nrepo.py\ntests/test_service.py\nrequirements.txt\nDockerfile';
  const [treePaths, setTreePaths] = useState(defaultPaths);
  const treeOut = useMemo(() => generateProjectTree(treePaths.split(/\r?\n/)), [treePaths]);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const tabs: Array<{ id: UtilTab; label: string }> = [
    { id: 'json', label: 'JSON Formatter' },
    { id: 'regex', label: 'Regex + Python re' },
    { id: 'sql', label: 'SQL Formatter' },
    { id: 'markdown', label: 'Markdown Preview' },
    { id: 'diff', label: 'Diff Viewer' },
    { id: 'snippets', label: 'Python Snippets' },
    { id: 'algo', label: 'Algorithm Visualizer' },
    { id: 'deps', label: 'Dependency Inspector' },
    { id: 'docstring', label: 'Docstring Generator' },
    { id: 'tree', label: 'Project Tree' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 pb-20 sm:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
          <Wrench className="h-5 w-5 text-cyan-500" />
          <span>Developer Utilities</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
          Focused, local-first software engineering tools crafted for Python developers.
        </p>
      </header>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                : 'border-slate-200 bg-white text-slate-600 hover:border-cyan-500/40 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        {tab === 'json' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <textarea
              rows={10}
              value={jsonIn}
              onChange={(e) => setJsonIn(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200"
            />
            <pre
              className={`overflow-auto rounded-xl border p-3 font-mono text-xs ${
                jsonOut.ok
                  ? 'border-emerald-500/35 bg-emerald-500/5 text-emerald-800 dark:text-emerald-200'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-200'
              }`}
            >
              {jsonOut.text}
            </pre>
          </div>
        )}

        {tab === 'regex' && (
          <div className="space-y-3">
            <input
              type="text"
              value={regexPat}
              onChange={(e) => setRegexPat(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200"
            />
            <textarea
              rows={4}
              value={regexText}
              onChange={(e) => setRegexText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-white"
            />
            <div className="flex flex-wrap gap-1.5">
              {regexMatches.ok ? (
                regexMatches.items.length > 0 ? (
                  regexMatches.items.map((m, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg bg-cyan-500/15 px-2 py-1 font-mono text-xs text-cyan-700 dark:text-cyan-200"
                    >
                      {m}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">No matches.</span>
                )
              ) : (
                <span className="text-xs text-rose-500">{regexMatches.error}</span>
              )}
            </div>
            <pre className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-emerald-700 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-emerald-300">
              {`import re\nmatches = re.findall(r"${regexPat}", text)`}
            </pre>
          </div>
        )}

        {tab === 'sql' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <textarea
              rows={8}
              value={sqlIn}
              onChange={(e) => setSqlIn(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200"
            />
            <pre className="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-emerald-700 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-emerald-300">
              {formatSql(sqlIn)}
            </pre>
          </div>
        )}

        {tab === 'markdown' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <textarea
              rows={10}
              value={mdIn}
              onChange={(e) => setMdIn(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200"
            />
            <div
              className="prose prose-sm max-w-none overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-4 dark:prose-invert dark:border-[#1E2D45] dark:bg-[#050B16]"
              dangerouslySetInnerHTML={{ __html: mdHtml }}
            />
          </div>
        )}

        {tab === 'diff' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white">
              <GitCompare className="h-4 w-4 text-cyan-500" />
              <span>Code Comparison</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <textarea
                rows={5}
                value={diffA}
                onChange={(e) => setDiffA(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-white"
              />
              <textarea
                rows={5}
                value={diffB}
                onChange={(e) => setDiffB(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-white"
              />
            </div>
            <pre className="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]">
              {diffResult.map((part, idx) => (
                <span
                  key={idx}
                  className={
                    part.added
                      ? 'block bg-emerald-500/20 text-emerald-700 dark:text-emerald-200'
                      : part.removed
                        ? 'block bg-rose-500/20 text-rose-700 dark:text-rose-200'
                        : 'block text-slate-600 dark:text-slate-300'
                  }
                >
                  {part.value}
                </span>
              ))}
            </pre>
          </div>
        )}

        {tab === 'snippets' && (
          <div className="grid gap-3 md:grid-cols-2">
            {SNIPPETS.map((sn) => (
              <div
                key={sn.title}
                className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#1E2D45] dark:bg-[#101D30]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <FileCode2 className="h-3.5 w-3.5 text-cyan-500" />
                    <span>{sn.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText(sn.title, sn.code)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] dark:border-[#1E2D45]"
                  >
                    {copiedId === sn.title ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedId === sn.title ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="overflow-auto rounded-lg bg-white p-2.5 font-mono text-[11px] text-slate-800 dark:bg-[#050B16] dark:text-cyan-200">
                  {sn.code}
                </pre>
              </div>
            ))}
          </div>
        )}

        {tab === 'algo' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-800 dark:text-white">
                Bubble Sort Step-by-Step Visualizer
                {algoStep.done ? ' · Sorted!' : ` · Pass ${algoStep.i + 1}, Comparing index ${algoStep.j} & ${algoStep.j + 1}`}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={algoStep.done}
                  onClick={stepBubbleSort}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" /> Next Step
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setArr(INITIAL_ARRAY);
                    setAlgoStep({ i: 0, j: 0, done: false });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-[#1E2D45]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </div>
            </div>
            <div className="flex h-48 items-end justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#050B16]">
              {arr.map((val, idx) => {
                const isComparing = !algoStep.done && (idx === algoStep.j || idx === algoStep.j + 1);
                const isSorted = algoStep.done || idx >= arr.length - algoStep.i;
                return (
                  <div key={idx} className="flex flex-col items-center gap-1">
                    <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
                      {val}
                    </span>
                    <div
                      className={`w-8 rounded-t-lg transition-all sm:w-10 ${
                        isSorted
                          ? 'bg-emerald-500'
                          : isComparing
                            ? 'bg-amber-400'
                            : 'bg-cyan-500'
                      }`}
                      style={{ height: `${Math.max(16, val * 2.5)}px` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'deps' && (
          <div className="space-y-3">
            <textarea
              rows={5}
              value={depsIn}
              onChange={(e) => setDepsIn(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              {depsParsed.map((d) => (
                <div
                  key={d.raw}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-[#1E2D45] dark:bg-[#101D30]"
                >
                  <div className="flex items-center justify-between font-mono font-bold">
                    <span className="text-slate-900 dark:text-white">{d.name}</span>
                    <span className={d.pinned ? 'text-emerald-500' : 'text-amber-500'}>
                      {d.specifier || 'unpinned'}
                    </span>
                  </div>
                  {d.warning && <p className="mt-1 text-[11px] text-amber-500">{d.warning}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'docstring' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <textarea
              rows={10}
              value={docIn}
              onChange={(e) => setDocIn(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200"
            />
            <pre className="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-emerald-700 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-emerald-300">
              {docOut}
            </pre>
          </div>
        )}

        {tab === 'tree' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <FolderTree className="h-4 w-4 text-cyan-500" /> File paths (one per line)
              </div>
              <textarea
                rows={10}
                value={treePaths}
                onChange={(e) => setTreePaths(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200"
              />
            </div>
            <pre className="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-emerald-300">
              {treeOut}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
};
