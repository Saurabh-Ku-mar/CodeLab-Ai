import React, { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Package, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { installPythonPackages, listPythonPackages } from '../lib/runtimes/workerRunners';
import { useIdeStore } from '../store/useIdeStore';

interface NpmSearchPackage {
  package: {
    name: string;
    version: string;
    description?: string;
    links?: { npm?: string };
  };
}

interface PackageManagerModalProps {
  open: boolean;
  onClose: () => void;
}

const POPULAR_PYTHON_PACKAGES = [
  { name: 'numpy', desc: 'N-dimensional arrays & numerical computing' },
  { name: 'pandas', desc: 'DataFrames, CSV analysis & tabular data' },
  { name: 'matplotlib', desc: 'Plotting & chart visualization (Agg PNG)' },
  { name: 'sympy', desc: 'Symbolic mathematics & algebra' },
  { name: 'pillow', desc: 'Image manipulation & processing' },
  { name: 'requests', desc: 'Pure-Python HTTP client (subject to browser CORS)' },
];

export const PackageManagerModal: React.FC<PackageManagerModalProps> = ({ open, onClose }) => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const updateFileContent = useIdeStore((s) => s.updateFileContent);
  const createFile = useIdeStore((s) => s.createFile);
  const bumpPreviewNonce = useIdeStore((s) => s.bumpPreviewNonce);
  const installedPythonPackages = useIdeStore((s) => s.installedPythonPackages);
  const pythonPkgStatus = useIdeStore((s) => s.pythonPkgStatus);

  const isPythonProject = Boolean(
    activeProject?.runtimeMode === 'python' ||
      activeProject?.files.some((f) => f.path === activeProject.activeFilePath && f.language === 'python')
  );

  const [tab, setTab] = useState<'npm' | 'python'>(isPythonProject ? 'python' : 'npm');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<NpmSearchPackage[]>([]);
  const [manualName, setManualName] = useState('');
  const [manualVersion, setManualVersion] = useState('latest');

  const [pyPkgInput, setPyPkgInput] = useState('');

  useEffect(() => {
    if (open) {
      setTab(isPythonProject ? 'python' : 'npm');
    }
  }, [open, isPythonProject]);

  const pkgFile = activeProject?.files.find((f) => f.path === 'package.json');
  const reqFile = activeProject?.files.find((f) => f.path === 'requirements.txt');

  const parsedPkg = useMemo(() => {
    if (!pkgFile) {
      return {
        name: activeProject?.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'codelab-app',
        version: '1.0.0',
        private: true,
        dependencies: {} as Record<string, string>,
      };
    }
    try {
      const obj = JSON.parse(pkgFile.content) as Record<string, unknown>;
      return {
        ...obj,
        dependencies: (typeof obj.dependencies === 'object' && obj.dependencies
          ? obj.dependencies
          : {}) as Record<string, string>,
      };
    } catch {
      return null;
    }
  }, [pkgFile, activeProject?.name]);

  if (!open || !activeProject) return null;

  const writePackageJson = (nextDeps: Record<string, string>) => {
    const base = parsedPkg || {
      name: activeProject.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'codelab-app',
      version: '1.0.0',
      private: true,
    };
    const nextContent = JSON.stringify({ ...base, dependencies: nextDeps }, null, 2);
    if (pkgFile) {
      updateFileContent('package.json', nextContent);
    } else {
      createFile('package.json', nextContent);
    }
    bumpPreviewNonce();
  };

  const handleInstall = (pkgName: string, version: string) => {
    const clean = pkgName.trim();
    if (!/^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/.test(clean)) return;
    const currentDeps = { ...(parsedPkg?.dependencies || {}) };
    currentDeps[clean] = version.trim() || 'latest';
    writePackageJson(currentDeps);
  };

  const handleRemove = (pkgName: string) => {
    if (!parsedPkg) return;
    const nextDeps = { ...parsedPkg.dependencies };
    delete nextDeps[pkgName];
    writePackageJson(nextDeps);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(
        `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query.trim())}&size=8`
      );
      if (!res.ok) throw new Error('npm registry returned an error.');
      const data = (await res.json()) as { objects?: NpmSearchPackage[] };
      setResults(data.objects || []);
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : 'Unable to search npm registry.');
    } finally {
      setSearching(false);
    }
  };

  const handleInstallPython = async (pkgNames: string[]) => {
    const cleanList = pkgNames.map((p) => p.trim()).filter(Boolean);
    if (cleanList.length === 0) return;
    try {
      await installPythonPackages(cleanList);
      // Append to requirements.txt if not already listed
      const existingLines = (reqFile?.content || '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const nextLines = [...existingLines];
      for (const pkg of cleanList) {
        if (!nextLines.some((l) => l.toLowerCase() === pkg.toLowerCase())) {
          nextLines.push(pkg);
        }
      }
      const reqContent = `${nextLines.join('\n')}\n`;
      if (reqFile) updateFileContent('requirements.txt', reqContent);
      else createFile('requirements.txt', reqContent);
    } catch {
      // Error surfaced via pythonPkgStatus
    }
  };

  const depsEntries = Object.entries(parsedPkg?.dependencies || {});
  const installedPyNames = new Set(installedPythonPackages.map((p) => p.name.toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Package Manager"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-[#1E2D45]">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Package Manager
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Package Manager"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Runtime Tab Switcher */}
        <div className="flex border-b border-slate-200 px-5 pt-2 dark:border-[#1E2D45]">
          <button
            type="button"
            onClick={() => setTab('npm')}
            className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
              tab === 'npm'
                ? 'border-cyan-500 text-cyan-600 dark:text-cyan-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-[#A8B6C8] dark:hover:text-[#F1F5F9]'
            }`}
          >
            npm &amp; ESM Importmap ({depsEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('python')}
            className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
              tab === 'python'
                ? 'border-cyan-500 text-cyan-600 dark:text-cyan-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-[#A8B6C8] dark:hover:text-[#F1F5F9]'
            }`}
          >
            Python (Pyodide / micropip) ({installedPythonPackages.length})
          </button>
        </div>

        {tab === 'npm' ? (
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 text-xs">
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 text-slate-700 dark:text-cyan-100">
              Frontend packages added to <code className="font-mono">package.json</code> are automatically mapped via <code className="font-mono">esm.sh</code> inside the sandboxed preview importmap. Local Node.js CLI execution requires exporting the project as ZIP (COOP/COEP WebContainer headers are intentionally omitted to keep third-party OAuth and iframe previews functional).
            </div>

            {!parsedPkg && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-rose-700 dark:text-rose-300">
                Existing <code>package.json</code> contains invalid JSON. Fix syntax errors in the editor before modifying dependencies.
              </div>
            )}

            {/* Installed Dependencies */}
            <section>
              <h3 className="mb-2 font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Project Dependencies ({depsEntries.length})
              </h3>
              {depsEntries.length === 0 ? (
                <p className="rounded-lg border border-slate-200 p-3 text-slate-500 dark:border-[#1E2D45] dark:text-[#718096]">
                  No dependencies declared yet. Search npm below or add a package manually.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-[#1E2D45] dark:border-[#1E2D45]">
                  {depsEntries.map(([name, ver]) => (
                    <div key={name} className="flex items-center justify-between px-3 py-2">
                      <div>
                        <span className="font-mono font-medium text-slate-900 dark:text-[#F1F5F9]">
                          {name}
                        </span>
                        <span className="ml-2 font-mono text-slate-500 dark:text-[#718096]">{ver}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemove(name)}
                        className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                        title={`Remove ${name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Search npm registry */}
            <section className="space-y-3">
              <h3 className="font-semibold text-slate-900 dark:text-[#F1F5F9]">Search npm Registry</h3>
              <form onSubmit={handleSearch} className="flex gap-2">
                <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 dark:border-[#1E2D45] dark:bg-[#050B16]">
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search npm packages (e.g. lucide-react, zod, dayjs, chart.js)..."
                    className="w-full bg-transparent py-2 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  {searching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Search</span>
                </button>
              </form>

              {searchError && (
                <p className="text-rose-600 dark:text-rose-400">{searchError}</p>
              )}

              {results.length > 0 && (
                <div className="space-y-2">
                  {results.map(({ package: p }) => {
                    const installed = Boolean(parsedPkg?.dependencies[p.name]);
                    return (
                      <div
                        key={p.name}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-[#1E2D45]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-slate-900 dark:text-[#F1F5F9]">
                              {p.name}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">v{p.version}</span>
                          </div>
                          {p.description && (
                            <p className="mt-0.5 truncate text-slate-600 dark:text-[#A8B6C8]">
                              {p.description}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={!parsedPkg}
                          onClick={() => handleInstall(p.name, `^${p.version}`)}
                          className={`flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${
                            installed
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                              : 'bg-cyan-600 text-white hover:bg-cyan-500'
                          }`}
                        >
                          {installed ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                          <span>{installed ? 'Installed' : 'Install'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Direct Package Add */}
            <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-[#1E2D45]">
              <h3 className="font-semibold text-slate-900 dark:text-[#F1F5F9]">Add Package Directly</h3>
              <div className="flex flex-wrap gap-2">
                <input
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Package name (e.g. canvas-confetti)"
                  className="min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
                <input
                  value={manualVersion}
                  onChange={(e) => setManualVersion(e.target.value)}
                  placeholder="Version (e.g. ^1.9.3)"
                  className="w-32 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
                <button
                  type="button"
                  disabled={!manualName.trim() || !parsedPkg}
                  onClick={() => {
                    handleInstall(manualName, manualVersion);
                    setManualName('');
                  }}
                  className="rounded-lg border border-cyan-500 px-3.5 py-2 font-semibold text-cyan-700 hover:bg-cyan-500/10 disabled:opacity-40 dark:text-cyan-300"
                >
                  Add to package.json
                </button>
              </div>
            </section>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 text-xs">
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 text-slate-700 dark:text-cyan-100">
              Install Pyodide scientific wheels (<code>numpy</code>, <code>pandas</code>, <code>matplotlib</code>, <code>sympy</code>, <code>pillow</code>) or pure-Python PyPI packages via <code>micropip</code>. Network packages such as <code>requests</code> execute in WebAssembly and are subject to browser CORS policies.
            </div>

            {pythonPkgStatus.installing && (
              <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-3">
                <div className="mb-1.5 flex items-center justify-between text-cyan-700 dark:text-cyan-300">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {pythonPkgStatus.message || 'Installing Python packages...'}
                  </span>
                  <span className="font-mono">{pythonPkgStatus.progress ?? 0}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#101D30]">
                  <div
                    className="h-full bg-cyan-500 transition-all"
                    style={{ width: `${pythonPkgStatus.progress ?? 20}%` }}
                  />
                </div>
              </div>
            )}

            {pythonPkgStatus.error && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 whitespace-pre-wrap text-rose-700 dark:text-rose-300">
                {pythonPkgStatus.error}
              </div>
            )}

            {!pythonPkgStatus.installing && pythonPkgStatus.message && !pythonPkgStatus.error && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-300">
                {pythonPkgStatus.message}
              </div>
            )}

            {/* Install Custom PyPI Package */}
            <section className="space-y-2">
              <h3 className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Install Python Package via Pyodide / micropip
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleInstallPython(pyPkgInput.split(/[,\s]+/));
                  setPyPkgInput('');
                }}
                className="flex gap-2"
              >
                <input
                  value={pyPkgInput}
                  onChange={(e) => setPyPkgInput(e.target.value)}
                  placeholder="e.g. numpy, matplotlib, beautifulsoup4"
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
                <button
                  type="submit"
                  disabled={!pyPkgInput.trim() || pythonPkgStatus.installing}
                  className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  {pythonPkgStatus.installing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Install</span>
                </button>
              </form>
            </section>

            {/* Popular Scientific Packages */}
            <section className="space-y-2">
              <h3 className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Scientific &amp; Utility Packages
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {POPULAR_PYTHON_PACKAGES.map((pkg) => {
                  const isInst = installedPyNames.has(pkg.name.toLowerCase());
                  return (
                    <div
                      key={pkg.name}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 dark:border-[#1E2D45]"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-slate-900 dark:text-[#F1F5F9]">
                          {pkg.name}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-[#A8B6C8]">
                          {pkg.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={pythonPkgStatus.installing}
                        onClick={() => void handleInstallPython([pkg.name])}
                        className={`flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold ${
                          isInst
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : 'bg-cyan-600 text-white hover:bg-cyan-500'
                        }`}
                      >
                        {isInst ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        <span>{isInst ? 'Ready' : 'Install'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Installed Python Environment List */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Loaded Python Packages ({installedPythonPackages.length})
                </h3>
                <button
                  type="button"
                  onClick={() => void listPythonPackages()}
                  className="inline-flex items-center gap-1 text-cyan-600 hover:underline dark:text-cyan-400"
                >
                  <RefreshCw className="h-3 w-3" />
                  Refresh List
                </button>
              </div>
              {installedPythonPackages.length === 0 ? (
                <p className="rounded-lg border border-slate-200 p-3 text-slate-500 dark:border-[#1E2D45] dark:text-[#718096]">
                  No extra packages loaded in this Pyodide session yet. Install any package above to load it and sync <code>requirements.txt</code>.
                </p>
              ) : (
                <div className="max-h-48 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200 dark:divide-[#1E2D45] dark:border-[#1E2D45]">
                  {installedPythonPackages.map((p) => (
                    <div key={p.name} className="flex items-center justify-between px-3 py-1.5 font-mono">
                      <span className="text-slate-900 dark:text-[#F1F5F9]">{p.name}</span>
                      <span className="text-slate-500 dark:text-[#718096]">v{p.version}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
