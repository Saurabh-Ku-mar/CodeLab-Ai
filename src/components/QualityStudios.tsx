import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Globe,
  Loader2,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  generateRobotsTxt,
  generateSitemapXml,
  queryOsvVulnerabilities,
  scanProjectAccessibility,
  scanProjectPerformance,
  scanProjectSecurity,
  scanProjectSeo,
  type AuditFinding,
  type OsvVulnerability,
} from '../lib/quality/scanner';
import { useIdeStore } from '../store/useIdeStore';

interface LiveUrlScanResponse {
  url: string;
  https: boolean;
  status: number;
  redirectLocation: string | null;
  timing: { ttfbMs: number; totalMs: number };
  bytes: number;
  headers: Record<string, string | null>;
  seo: {
    title: string | null;
    description: string | null;
    canonical: string | null;
    ogTitle: string | null;
    htmlLang: string | null;
    h1Count: number;
    jsonLdCount: number;
    imgCount: number;
    imgMissingAlt: number;
    scriptCount: number;
  };
}

const FindingsList: React.FC<{ findings: AuditFinding[]; emptyMessage: string }> = ({
  findings,
  emptyMessage,
}) => {
  if (findings.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>{emptyMessage}</span>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {findings.map((f) => (
        <div
          key={f.id}
          className={`rounded-xl border p-3.5 text-xs ${
            f.severity === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200'
              : f.severity === 'warning'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#A8B6C8]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
            <span>{f.title}</span>
            <span className="font-mono text-[11px] opacity-80">
              {f.filePath}
              {f.line ? `:${f.line}` : ''}
            </span>
          </div>
          <p className="mt-1 opacity-90">{f.detail}</p>
        </div>
      ))}
    </div>
  );
};

const LiveUrlInspector: React.FC<{
  onResult?: (res: LiveUrlScanResponse) => void;
}> = ({ onResult }) => {
  const [url, setUrl] = useState('https://example.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<LiveUrlScanResponse | null>(null);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/scan/url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setScan(data as LiveUrlScanResponse);
      onResult?.(data as LiveUrlScanResponse);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Scan failed.');
      setScan(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
      <div>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
          Live Deployed URL Inspector (SSRF-Protected)
        </h2>
        <p className="mt-0.5 text-slate-500 dark:text-[#718096]">
          Inspect real HTTP status, TTFB timing, response security headers, and HTML metadata for any public URL.
        </p>
      </div>

      <form onSubmit={handleScan} className="flex flex-wrap gap-2">
        <input
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://your-deployed-site.vercel.app"
          className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16]"
        />
        <button
          type="submit"
          disabled={loading}
          className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          <span>Inspect URL</span>
        </button>
      </form>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {scan && (
        <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-[#1E2D45]">
          <div className="grid gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 p-2.5 dark:border-[#1E2D45]">
              <div className="text-[11px] text-slate-500">HTTP Status</div>
              <div className="mt-0.5 font-mono font-bold">{scan.status}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-2.5 dark:border-[#1E2D45]">
              <div className="text-[11px] text-slate-500">Protocol</div>
              <div className="mt-0.5 font-mono font-bold">{scan.https ? 'HTTPS' : 'HTTP'}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-2.5 dark:border-[#1E2D45]">
              <div className="text-[11px] text-slate-500">TTFB / Total</div>
              <div className="mt-0.5 font-mono font-bold">
                {scan.timing.ttfbMs}ms / {scan.timing.totalMs}ms
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-2.5 dark:border-[#1E2D45]">
              <div className="text-[11px] text-slate-500">Payload Size</div>
              <div className="mt-0.5 font-mono font-bold">{(scan.bytes / 1024).toFixed(1)} KB</div>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {Object.entries(scan.headers).map(([header, value]) => (
              <div
                key={header}
                className="flex items-center justify-between gap-2 rounded border border-slate-100 px-3 py-1.5 dark:border-[#101D30]"
              >
                <span className="font-mono text-[11px] text-slate-500">{header}</span>
                <span
                  className={`max-w-[200px] truncate font-mono text-[11px] ${
                    value ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                  }`}
                  title={value || 'Not present'}
                >
                  {value || 'Missing'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const SeoStudioView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const createFile = useIdeStore((s) => s.createFile);
  const updateFileContent = useIdeStore((s) => s.updateFileContent);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);

  const [siteBaseUrl, setSiteBaseUrl] = useState('https://example.com');
  const [generatedNote, setGeneratedNote] = useState<string | null>(null);

  const seoReport = useMemo(
    () => scanProjectSeo(activeProject?.files ?? []),
    [activeProject?.files]
  );

  const writeProjectFile = (path: string, content: string) => {
    if (!activeProject) return;
    if (activeProject.files.some((f) => f.path === path)) {
      updateFileContent(path, content);
    } else {
      createFile(path, content);
    }
    setGeneratedNote(`Updated ${path} in ${activeProject.name}`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
            <Globe className="h-4 w-4" />
            <span className="text-xs font-semibold">Search &amp; Social Discovery</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">SEO Studio</h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
            Audit project meta tags, Open Graph snippets, heading hierarchy, and generate valid sitemap.xml &amp; robots.txt files.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveSection('ai-builder')}
          className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 px-3.5 py-2 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/10 dark:text-cyan-300"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Optimize with AI</span>
        </button>
      </div>

      {/* Google Search Snippet Preview */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Search Snippet Preview (Observed from Project)
          </h2>
          <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#050B16]">
            <div className="text-xs text-emerald-700 dark:text-emerald-400">{siteBaseUrl}</div>
            <div className="mt-0.5 text-base font-semibold text-cyan-700 dark:text-cyan-300">
              {seoReport.title || 'Missing <title> element'}
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
              {seoReport.description || 'Add <meta name="description" content="..." /> in index.html to control how search engines summarize this page.'}
            </p>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div className="rounded border border-slate-200 p-2 dark:border-[#1E2D45]">
              <div className="text-[11px] text-slate-500">H1 Count</div>
              <div className="font-mono font-bold">{seoReport.h1Count}</div>
            </div>
            <div className="rounded border border-slate-200 p-2 dark:border-[#1E2D45]">
              <div className="text-[11px] text-slate-500">JSON-LD Blocks</div>
              <div className="font-mono font-bold">{seoReport.jsonLdCount}</div>
            </div>
            <div className="rounded border border-slate-200 p-2 dark:border-[#1E2D45]">
              <div className="text-[11px] text-slate-500">OG Title</div>
              <div className="font-mono font-bold">{seoReport.ogTitle ? 'Present' : 'Missing'}</div>
            </div>
          </div>
        </div>

        {/* Generators */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="text-sm font-semibold">Sitemap &amp; Robots Generator</h2>
          <input
            type="url"
            value={siteBaseUrl}
            onChange={(e) => setSiteBaseUrl(e.target.value)}
            placeholder="https://yourdomain.com"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                writeProjectFile('sitemap.xml', generateSitemapXml(siteBaseUrl, activeProject?.files ?? []))
              }
              className="rounded-lg bg-cyan-600 px-3.5 py-2 font-semibold text-white hover:bg-cyan-500"
            >
              Generate sitemap.xml
            </button>
            <button
              type="button"
              onClick={() => writeProjectFile('robots.txt', generateRobotsTxt(siteBaseUrl))}
              className="rounded-lg border border-slate-200 px-3.5 py-2 font-medium hover:bg-slate-100 dark:border-[#1E2D45] dark:hover:bg-[#101D30]"
            >
              Generate robots.txt
            </button>
          </div>
          {generatedNote && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-emerald-700 dark:text-emerald-300">
              {generatedNote}
            </div>
          )}
        </div>
      </div>

      <FindingsList
        findings={seoReport.findings}
        emptyMessage="All inspected HTML files include title, meta description, Open Graph title, and H1 heading."
      />

      <LiveUrlInspector />
    </div>
  );
};

export const SecurityCenterView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);

  const [osvLoading, setOsvLoading] = useState(false);
  const [osvError, setOsvError] = useState<string | null>(null);
  const [osvVulns, setOsvVulns] = useState<OsvVulnerability[] | null>(null);

  const secFindings = useMemo(
    () => scanProjectSecurity(activeProject?.files ?? []),
    [activeProject?.files]
  );

  const pkgFile = activeProject?.files.find((f) => f.path === 'package.json');

  const handleOsvScan = async () => {
    if (!pkgFile) return;
    setOsvLoading(true);
    setOsvError(null);
    try {
      const vulns = await queryOsvVulnerabilities(pkgFile.content);
      setOsvVulns(vulns);
    } catch (err: unknown) {
      setOsvError(err instanceof Error ? err.message : 'OSV check failed.');
    } finally {
      setOsvLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div>
        <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
          <ShieldCheck className="h-4 w-4" />
          <span className="text-xs font-semibold">Static Analysis &amp; Header Audit</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
          Security Center
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
          Scan project source files for hardcoded secrets, XSS sinks, dependency advisories via OSV.dev, and inspect live HTTP security headers.
        </p>
      </div>

      {/* Sandboxed Architecture Verification Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center gap-2 font-semibold text-cyan-600 dark:text-cyan-400">
            <Lock className="h-4 w-4" />
            <span>Opaque Sandbox Origin</span>
          </div>
          <p className="mt-1.5 text-slate-600 dark:text-[#A8B6C8]">
            Preview iframes omit <code className="font-mono">allow-same-origin</code>, isolating user preview scripts from parent IDE tokens and IndexedDB.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center gap-2 font-semibold text-cyan-600 dark:text-cyan-400">
            <ShieldAlert className="h-4 w-4" />
            <span>Secrets &amp; Token Hygiene</span>
          </div>
          <p className="mt-1.5 text-slate-600 dark:text-[#A8B6C8]">
            AI, GitHub, and Vercel tokens never touch <code className="font-mono">localStorage</code>; server scanners block private/loopback SSRF targets.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center gap-2 font-semibold text-cyan-600 dark:text-cyan-400">
            <AlertTriangle className="h-4 w-4" />
            <span>Project Findings</span>
          </div>
          <p className="mt-1.5 font-mono text-lg font-bold text-slate-900 dark:text-[#F1F5F9]">
            {secFindings.length} {secFindings.length === 1 ? 'issue' : 'issues'}
          </p>
        </div>
      </div>

      {/* Source Scan Results */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Source Secret &amp; XSS Sink Scan</h2>
        <FindingsList
          findings={secFindings}
          emptyMessage="No hardcoded secret patterns, eval/Function calls, or unguarded innerHTML sinks found in project files."
        />
      </section>

      {/* Dependency Advisory Lookup (OSV.dev) */}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">npm Dependency Advisory Check (OSV.dev)</h2>
            <p className="text-slate-500 dark:text-[#718096]">
              Queries the public Open Source Vulnerabilities database for packages in <code className="font-mono">package.json</code>.
            </p>
          </div>
          <button
            type="button"
            disabled={!pkgFile || osvLoading}
            onClick={() => void handleOsvScan()}
            className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 font-semibold text-white hover:bg-cyan-500 disabled:opacity-40"
          >
            {osvLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{pkgFile ? 'Scan package.json' : 'No package.json'}</span>
          </button>
        </div>

        {osvError && <p className="text-rose-500">{osvError}</p>}
        {osvVulns && (
          osvVulns.length === 0 ? (
            <p className="text-emerald-600 dark:text-emerald-400">
              No advisories returned by OSV.dev for current package.json entries.
            </p>
          ) : (
            <div className="space-y-2">
              {osvVulns.map((v, i) => (
                <div key={i} className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
                  <div className="font-mono font-semibold">
                    {v.packageName}@{v.version} — {v.id}
                  </div>
                  <p className="mt-1">{v.summary}</p>
                </div>
              ))}
            </div>
          )
        )}
      </section>

      <LiveUrlInspector />
    </div>
  );
};

export const PerformanceStudioView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);

  const perf = useMemo(
    () => scanProjectPerformance(activeProject?.files ?? []),
    [activeProject?.files]
  );
  const a11yFindings = useMemo(
    () => scanProjectAccessibility(activeProject?.files ?? []),
    [activeProject?.files]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div>
        <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
          <Activity className="h-4 w-4" />
          <span className="text-xs font-semibold">Bundle Footprint &amp; Accessibility</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
          Performance &amp; Accessibility Studio
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
          Real payload measurements, render-blocking script checks, WCAG HTML landmark audits, and live TTFB inspection.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500">Total Source Footprint</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">
            {(perf.totalBytes / 1024).toFixed(1)} KB
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500">Total Files</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{perf.fileCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500">Blocking Scripts</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{perf.blockingScripts}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500">A11y Diagnostics</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{a11yFindings.length}</div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
        <h2 className="mb-3 text-sm font-semibold">Largest Project Files</h2>
        <div className="space-y-2">
          {perf.largestFiles.map((f) => (
            <div key={f.path} className="flex items-center justify-between border-b border-slate-100 pb-1.5 dark:border-[#101D30]">
              <span className="font-mono">{f.path}</span>
              <span className="font-mono text-cyan-600 dark:text-cyan-400">
                {(f.bytes / 1024).toFixed(2)} KB
              </span>
            </div>
          ))}
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Performance Checks</h2>
        <FindingsList
          findings={perf.findings}
          emptyMessage="No oversized files, missing viewports, or blocking external scripts detected."
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Accessibility (WCAG) Checks</h2>
        <FindingsList
          findings={a11yFindings}
          emptyMessage="HTML pages include lang attribute, <main> landmark, and image alt attributes."
        />
      </section>

      <LiveUrlInspector />
    </div>
  );
};
