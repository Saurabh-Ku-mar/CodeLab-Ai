import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  analyzePythonCode,
  formatPythonBlackStyle,
  parseRequirementsTxt,
} from '../../lib/pythonQuality';
import { useIdeStore } from '../../store/useIdeStore';

interface OsvVuln {
  id: string;
  summary?: string;
}

export const CodeQualitySecurityView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const activePyFile = activeProject?.files.find((f) => f.path.endsWith('.py'));
  const [code, setCode] = useState(
    activePyFile?.content ||
      `import os\nimport sqlite3\n\ndef fetch_user(name: str):\n    conn = sqlite3.connect(":memory:")\n    # Example unsafe pattern to detect:\n    return conn.execute(f"SELECT * FROM users WHERE name = '{name}'").fetchall()\n`
  );
  const [requirements, setRequirements] = useState('fastapi>=0.115.0\nrequests==2.31.0\npyyaml==5.3.1\n');
  const [osvResults, setOsvResults] = useState<Array<{ pkg: string; vulns: OsvVuln[] }> | null>(null);
  const [osvError, setOsvError] = useState<string | null>(null);
  const [scanningOsv, setScanningOsv] = useState(false);

  const report = useMemo(() => analyzePythonCode(code), [code]);
  const parsedReqs = useMemo(() => parseRequirementsTxt(requirements), [requirements]);

  const handleFormat = () => {
    setCode(formatPythonBlackStyle(code));
  };

  const runOsvAudit = async () => {
    setScanningOsv(true);
    setOsvError(null);
    setOsvResults(null);
    try {
      const results: Array<{ pkg: string; vulns: OsvVuln[] }> = [];
      for (const req of parsedReqs.slice(0, 12)) {
        const version = req.specifier.replace(/^==/, '').trim();
        const body: Record<string, unknown> = {
          package: { name: req.name, ecosystem: 'PyPI' },
        };
        if (req.pinned && version) body.version = version;
        const res = await fetch('https://api.osv.dev/v1/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (!res.ok) continue;
        const data = (await res.json()) as { vulns?: OsvVuln[] };
        results.push({
          pkg: req.raw,
          vulns: (data.vulns ?? []).slice(0, 5),
        });
      }
      setOsvResults(results);
    } catch {
      setOsvError('Could not reach api.osv.dev (check network/CORS). Local static security checks remain active.');
    } finally {
      setScanningOsv(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 pb-20 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-cyan-500" />
            <span>Code Quality &amp; Security Audit</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
            Runs 100% locally in your browser — Ruff-style lint, Black-style format, mypy-style typing checks, secret detection, unsafe code audit, and optional PyPI OSV CVE scan.
          </p>
        </div>
        <button
          type="button"
          onClick={handleFormat}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 text-xs font-semibold text-white hover:bg-cyan-500"
        >
          <Wand2 className="h-3.5 w-3.5" />
          <span>Auto-Format (PEP 8)</span>
        </button>
      </header>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-[11px] text-slate-500">Errors</div>
          <div className="text-xl font-bold tabular-nums text-rose-500">{report.summary.errors}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-[11px] text-slate-500">Warnings</div>
          <div className="text-xl font-bold tabular-nums text-amber-500">{report.summary.warnings}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-[11px] text-slate-500">Type Coverage</div>
          <div className="text-xl font-bold tabular-nums text-cyan-500">
            {report.typeAnnotationCoverage}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-[11px] text-slate-500">Complexity</div>
          <div className="text-xl font-bold tabular-nums text-teal-500">
            {report.complexityScore} ({report.complexityLabel})
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-[11px] text-slate-500">Secrets Flagged</div>
          <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {report.secretHits.length}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-white">
              Python Source (analyzed locally)
            </span>
            <span className="text-[11px] text-slate-400">
              {report.lineCount} lines · {report.functionCount} fn · {report.classCount} cls
            </span>
          </div>
          <textarea
            rows={14}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-100"
          />
        </section>

        <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="text-xs font-bold text-slate-800 dark:text-white">
            Findings ({report.issues.length})
          </h2>
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {report.issues.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
                <span>Clean! No lint, typing, secret, or unsafe pattern issues found.</span>
              </div>
            ) : (
              report.issues.map((issue) => (
                <div
                  key={issue.id}
                  className={`rounded-xl border p-3 text-xs ${
                    issue.severity === 'error'
                      ? 'border-rose-500/35 bg-rose-500/10'
                      : issue.severity === 'warning'
                        ? 'border-amber-500/35 bg-amber-500/10'
                        : 'border-cyan-500/25 bg-cyan-500/5'
                  }`}
                >
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
                    {issue.severity === 'error' ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
                    ) : issue.severity === 'warning' ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-cyan-500" />
                    )}
                    <span>
                      {issue.tool.toUpperCase()} {issue.rule} · Line {issue.line}
                    </span>
                  </div>
                  <div className="mt-1 font-medium text-slate-900 dark:text-white">
                    {issue.message}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-[#A8B6C8]">
                    Fix: {issue.suggestion}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* PyPI OSV Dependency Audit */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Dependency Security Audit (requirements.txt → PyPI OSV)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-[#A8B6C8]">
              Opt-in query sends only package names &amp; versions (never your private source code) to api.osv.dev.
            </p>
          </div>
          <button
            type="button"
            disabled={scanningOsv}
            onClick={() => void runOsvAudit()}
            className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 disabled:opacity-50 dark:text-cyan-300"
          >
            {scanningOsv ? 'Checking OSV...' : 'Audit Dependencies'}
          </button>
        </div>

        <textarea
          rows={4}
          value={requirements}
          onChange={(e) => setRequirements(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-emerald-300"
        />

        {osvError && <p className="text-xs text-amber-600 dark:text-amber-300">{osvError}</p>}

        {osvResults && (
          <div className="grid gap-2 sm:grid-cols-2">
            {osvResults.map((item) => (
              <div
                key={item.pkg}
                className={`rounded-xl border p-3 text-xs ${
                  item.vulns.length > 0
                    ? 'border-rose-500/35 bg-rose-500/10'
                    : 'border-emerald-500/30 bg-emerald-500/10'
                }`}
              >
                <div className="font-mono font-bold text-slate-900 dark:text-white">{item.pkg}</div>
                {item.vulns.length === 0 ? (
                  <div className="mt-1 text-emerald-700 dark:text-emerald-300">
                    No advisories returned by OSV.
                  </div>
                ) : (
                  <ul className="mt-1 space-y-0.5 text-rose-700 dark:text-rose-200">
                    {item.vulns.map((v) => (
                      <li key={v.id}>
                        <span className="font-mono font-semibold">{v.id}</span>
                        {v.summary ? ` — ${v.summary}` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
