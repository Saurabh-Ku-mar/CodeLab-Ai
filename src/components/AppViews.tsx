import React, { useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Cloud,
  CloudOff,
  CloudUpload,
  Copy,
  Database,
  Download,
  FileCode2,
  FolderGit2,
  FolderPlus,
  Globe,
  GraduationCap,
  LayoutTemplate,
  Play,
  Plus,
  Rocket,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { ALL_LANGUAGES } from '../lib/languages';
import {
  deleteCloudProject,
  listCloudProjects,
  pullProjectFromCloud,
  pushProjectToCloud,
  type CloudProjectSummary,
} from '../lib/supabase/cloudSync';
import { PROJECT_TEMPLATES } from '../lib/templates';
import { exportProjectToZip, importProjectFromZip, triggerBlobDownload } from '../lib/zip';
import { useAuthStore } from '../store/useAuthStore';
import { useIdeStore } from '../store/useIdeStore';

export const HomeView: React.FC = () => {
  const projects = useIdeStore((s) => s.projects);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);
  const openProject = useIdeStore((s) => s.openProject);
  const createProjectFromTemplate = useIdeStore((s) => s.createProjectFromTemplate);

  const studios = [
    { section: 'academy' as const, icon: GraduationCap, title: '1. Python Academy', desc: '40 bilingual chapters (English & हिंदी) across 5 stages with runnable Pyodide code, MCQs, and sequential unlocking.' },
    { section: 'playground' as const, icon: FileCode2, title: '2. Python IDE', desc: 'Monaco Editor (primary) + CodeMirror 6 with Pyodide Web Worker, input(), stdout/stderr, and optional Linux sandbox.' },
    { section: 'projects' as const, icon: FolderPlus, title: '3. Project Lab', desc: 'Multi-file Python workspace with folders, ZIP import/export, snapshots, and main.py execution.' },
    { section: 'terminal' as const, icon: Play, title: '4. Terminal & Packages', desc: 'Real Python 3 REPL, micropip package manager, requirements.txt export, and isolated backend Linux shell.' },
    { section: 'debug-lab' as const, icon: ShieldCheck, title: '5. Debugging Lab', desc: 'Interactive traceback parser for Syntax/Name/Type/Value/Indentation errors, before/after diff, and AI assist.' },
    { section: 'testing-lab' as const, icon: Activity, title: '6. Testing Lab', desc: 'Run real Python unittest / pytest-style test suites directly inside an isolated Pyodide Web Worker.' },
    { section: 'api-playground' as const, icon: Send, title: '7. API Studio', desc: 'Test HTTP endpoints via SSRF-protected proxy and generate Python requests / httpx snippets.' },
    { section: 'database' as const, icon: Database, title: '8. Database Studio', desc: 'Interactive in-browser SQLite Lab (sqlite3 in Pyodide) alongside Supabase tables, RLS, Storage, and Realtime.' },
    { section: 'integrations' as const, icon: FolderGit2, title: '9. Git & GitHub Studio', desc: 'Browse repos, view commits, import projects, commit and push using session-memory tokens.' },
    { section: 'quality' as const, icon: ShieldCheck, title: '10. Code Quality & Security', desc: 'Local Ruff-style lint, PEP 8 format, mypy-style typing checks, secret scan, and opt-in PyPI OSV audit.' },
    { section: 'deployments' as const, icon: Rocket, title: '11. Build & Deploy Studio', desc: 'Generate Dockerfile, Procfile, runtime.txt, requirements.txt, pyproject.toml, or deploy static builds.' },
    { section: 'ai-builder' as const, icon: Sparkles, title: '12. AI Coding Assistant', desc: 'Python-focused Gemini / OpenAI-compatible assistant with diff preview before applying changes.' },
    { section: 'devtools' as const, icon: Wrench, title: '13. Developer Utilities', desc: 'JSON, Regex + Python re, SQL formatter, Markdown preview, Diff, Snippets, Algorithm Visualizer, Docstrings & Tree.' },
    { section: 'templates' as const, icon: LayoutTemplate, title: '14. Project Templates', desc: 'Python-first blueprints and published interactive template previews with copyable source code.' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 md:px-6 md:py-10">
      {/* Hero */}
      <section className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-[#091426] via-[#0C1D36] to-[#050B16] p-6 text-slate-100 shadow-2xl md:p-10">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-wide text-cyan-400">
            CodeLab AI · Python Developer Ecosystem · Founded by Saurabh Kumar
          </p>
          <h1
            className="mt-2 text-3xl font-bold tracking-tight text-white md:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            14 dedicated Python workspaces — free for everyone, bilingual in English &amp; हिंदी.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300 md:text-base">
            Learn through 40 hands-on chapters, write and execute real Python in Pyodide, debug tracebacks, run unit tests, query SQLite, audit code security, manage GitHub repos, and prepare production deployments — all in one platform.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setActiveSection('academy')}
              className="flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-[#04101d] transition-colors hover:bg-cyan-400"
            >
              <GraduationCap className="h-4 w-4" />
              <span>Start 40-Chapter Python Academy</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('playground')}
              className="flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-5 py-2.5 text-sm font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20"
            >
              <Play className="h-4 w-4" />
              <span>Open Python IDE</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('reminders')}
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/60 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-cyan-500/40"
            >
              <span>Daily Goals &amp; Reminders</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Six Integrated Studios */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Integrated Workspaces</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => setActiveSection('seo')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <Globe className="h-3 w-3 text-cyan-500" /> SEO Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('performance')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <Activity className="h-3 w-3 text-cyan-500" /> Performance
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('api-playground')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <Send className="h-3 w-3 text-cyan-500" /> API Tester
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('integrations')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <FolderGit2 className="h-3 w-3 text-cyan-500" /> GitHub
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('devtools')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <Wrench className="h-3 w-3 text-cyan-500" /> 17 Dev Tools
            </button>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {studios.map((st) => {
            const Icon = st.icon;
            return (
              <button
                key={st.section}
                type="button"
                onClick={() => setActiveSection(st.section)}
                className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-cyan-500/60 dark:border-[#1E2D45] dark:bg-[#091426]"
              >
                <Icon className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
                <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {st.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                  {st.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Projects */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent Local Projects</h2>
          <button
            type="button"
            onClick={() => setActiveSection('projects')}
            className="text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
          >
            Manage all projects
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.slice(0, 3).map((proj) => (
            <button
              key={proj.id}
              type="button"
              onClick={() => void openProject(proj.id)}
              className="rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-cyan-500/50 dark:border-[#1E2D45] dark:bg-[#091426]"
            >
              <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">{proj.name}</div>
              <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-[#A8B6C8]">
                {proj.description}
              </p>
              <div className="mt-3 text-xs text-slate-500 dark:text-[#718096]">
                {proj.files.length} files · Updated {new Date(proj.updatedAt).toLocaleDateString()}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Quick Start Templates */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Quick Start Templates</h2>
          <button
            type="button"
            onClick={() => setActiveSection('templates')}
            className="text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
          >
            View all {PROJECT_TEMPLATES.length} templates
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROJECT_TEMPLATES.slice(0, 4).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => void createProjectFromTemplate(tpl.id)}
              className="rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-cyan-500/50 dark:border-[#1E2D45] dark:bg-[#091426]"
            >
              <div className="text-xs font-medium text-cyan-600 dark:text-cyan-400">{tpl.category}</div>
              <div className="mt-1 font-semibold text-slate-900 dark:text-[#F1F5F9]">{tpl.name}</div>
              <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">{tpl.description}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export const ProjectsView: React.FC = () => {
  const projects = useIdeStore((s) => s.projects);
  const openProject = useIdeStore((s) => s.openProject);
  const createProjectFromTemplate = useIdeStore((s) => s.createProjectFromTemplate);
  const createImportedProject = useIdeStore((s) => s.createImportedProject);
  const duplicateProject = useIdeStore((s) => s.duplicateProject);
  const deleteProjectById = useIdeStore((s) => s.deleteProjectById);
  const upsertExternalProject = useIdeStore((s) => s.upsertExternalProject);

  const authUser = useAuthStore((s) => s.user);
  const authConfig = useAuthStore((s) => s.config);
  const recordAudit = useAuthStore((s) => s.recordAudit);

  const [query, setQuery] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [cloudProjects, setCloudProjects] = useState<CloudProjectSummary[]>([]);
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const supabaseConfigured = authConfig.source !== 'none';

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.description.toLowerCase().includes(query.toLowerCase())
  );

  const handleZipImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const imported = await importProjectFromZip(file);
      await createImportedProject(imported.name, imported.files, imported.folders);
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'ZIP import failed.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">My Projects</h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
            Stored locally in IndexedDB with automatic saving and ZIP import/export.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,application/zip"
            onChange={(e) => void handleZipImport(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import ZIP</span>
          </button>
          <button
            type="button"
            onClick={() => void createProjectFromTemplate('blank-html', `Project ${projects.length + 1}`)}
            className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {importError && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {importError}
        </div>
      )}

      {/* Search */}
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-[#1E2D45] dark:bg-[#091426]">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search local projects..."
          className="w-full bg-transparent text-xs focus:outline-none"
        />
      </div>

      {/* Project List */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((proj) => (
          <div
            key={proj.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]"
          >
            <div>
              <button
                type="button"
                onClick={() => void openProject(proj.id)}
                className="text-left text-base font-semibold text-slate-900 hover:text-cyan-600 dark:text-[#F1F5F9] dark:hover:text-cyan-400"
              >
                {proj.name}
              </button>
              <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">{proj.description}</p>
              <div className="mt-3 text-xs text-slate-500 dark:text-[#718096]">
                {proj.files.length} files · {new Date(proj.updatedAt).toLocaleString()}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-[#1E2D45]">
              <button
                type="button"
                onClick={() => void openProject(proj.id)}
                className="text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
              >
                Open IDE
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={async () => {
                    const blob = await exportProjectToZip(proj);
                    triggerBlobDownload(blob, `${proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zip`);
                  }}
                  title="Export ZIP"
                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void duplicateProject(proj.id)}
                  title="Duplicate Project"
                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setCloudStatus(null);
                      await pushProjectToCloud(proj);
                      recordAudit('cloud.push', 'project', proj.name);
                      setCloudStatus(`Synced "${proj.name}" to Supabase cloud.`);
                      const list = await listCloudProjects();
                      setCloudProjects(list);
                    } catch (err: unknown) {
                      setCloudStatus(err instanceof Error ? err.message : 'Cloud sync requires signing in to Supabase.');
                    }
                  }}
                  title="Sync Project to Supabase Cloud"
                  className="rounded p-1.5 text-cyan-600 hover:bg-cyan-500/10 dark:text-cyan-400"
                >
                  <CloudUpload className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void deleteProjectById(proj.id)}
                  title="Delete Project"
                  className="rounded p-1.5 text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Optional Cloud Sync Status */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {supabaseConfigured ? (
              <Cloud className="mt-0.5 h-5 w-5 text-cyan-500" />
            ) : (
              <CloudOff className="mt-0.5 h-5 w-5 text-slate-400" />
            )}
            <div>
              <h2 className="text-sm font-semibold">Optional Supabase Cloud Sync</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                {supabaseConfigured && authUser
                  ? `Signed in as ${authUser.email || (authUser.user_metadata?.user_name ? `@${String(authUser.user_metadata.user_name)}` : 'GitHub User')}. Push local projects or pull cloud snapshots below.`
                  : supabaseConfigured
                    ? 'Supabase project connected. Sign in from the top-right Account button to sync projects across devices.'
                    : 'Cloud sync is optional and works with your own Supabase project URL + publishable key. Local IndexedDB persistence and ZIP export work offline with zero configuration.'}
              </p>
            </div>
          </div>
          {supabaseConfigured && authUser && (
            <button
              type="button"
              onClick={async () => {
                try {
                  setCloudStatus(null);
                  const list = await listCloudProjects();
                  setCloudProjects(list);
                } catch (err: unknown) {
                  setCloudStatus(err instanceof Error ? err.message : 'Unable to fetch cloud projects.');
                }
              }}
              className="rounded-lg border border-cyan-500/40 px-3 py-1.5 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/10 dark:text-cyan-300"
            >
              Load Cloud Projects
            </button>
          )}
        </div>

        {cloudStatus && (
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-800 dark:text-cyan-200">
            {cloudStatus}
          </div>
        )}

        {cloudProjects.length > 0 && (
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 text-xs dark:divide-[#1E2D45] dark:border-[#1E2D45]">
            {cloudProjects.map((cp) => (
              <div key={cp.id} className="flex items-center justify-between px-3 py-2">
                <div>
                  <span className="font-semibold">{cp.name}</span>
                  <span className="ml-2 text-slate-500">
                    Updated {new Date(cp.updated_at).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const pulled = await pullProjectFromCloud(cp.id);
                      await upsertExternalProject(pulled, 'playground');
                    }}
                    className="rounded bg-cyan-600 px-2.5 py-1 font-semibold text-white"
                  >
                    Pull to IDE
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCloudProject(cp.id);
                      setCloudProjects((prev) => prev.filter((p) => p.id !== cp.id));
                    }}
                    className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const TemplatesView: React.FC = () => {
  const createProjectFromTemplate = useIdeStore((s) => s.createProjectFromTemplate);
  const [category, setCategory] = useState<'All' | 'Web' | 'Application' | 'UI Page' | 'Python' | 'Full-Stack'>('All');

  const categories = ['All', 'Web', 'Application', 'UI Page', 'Python', 'Full-Stack'] as const;
  const filtered =
    category === 'All'
      ? PROJECT_TEMPLATES
      : PROJECT_TEMPLATES.filter((t) => t.category === category);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">Starter Templates</h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
            Create a complete, editable multi-file project from any starter template.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-[#091426]">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B6C8]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tpl) => (
          <div
            key={tpl.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]"
          >
            <div>
              <div className="text-xs font-medium text-cyan-600 dark:text-cyan-400">
                {tpl.category} · {tpl.files.length} files
              </div>
              <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {tpl.name}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                {tpl.description}
              </p>
              <div className="mt-3 font-mono text-[11px] text-slate-500 dark:text-[#718096]">
                {tpl.files.map((f) => f.path).join(' · ')}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void createProjectFromTemplate(tpl.id)}
              className="mt-4 flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Use Template</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const DocsView: React.FC<{ onOpenShortcuts?: () => void }> = ({ onOpenShortcuts }) => {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 md:px-6">
      <div>
        <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
          <BookOpen className="h-4 w-4" />
          <span className="text-xs font-semibold">Documentation</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold">CodeLab AI Architecture &amp; Runtimes</h1>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Keyboard Shortcuts</h2>
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500"
            >
              View All Shortcuts (Alt + K)
            </button>
          )}
        </div>
        <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
          <div className="flex justify-between rounded border border-slate-100 p-2 dark:border-[#1E2D45]">
            <span>Save &amp; Snapshot</span>
            <kbd className="font-mono text-cyan-600 dark:text-cyan-400">Ctrl / Cmd + S</kbd>
          </div>
          <div className="flex justify-between rounded border border-slate-100 p-2 dark:border-[#1E2D45]">
            <span>Run Project</span>
            <kbd className="font-mono text-cyan-600 dark:text-cyan-400">Ctrl / Cmd + Enter</kbd>
          </div>
          <div className="flex justify-between rounded border border-slate-100 p-2 dark:border-[#1E2D45]">
            <span>Find &amp; Replace</span>
            <kbd className="font-mono text-cyan-600 dark:text-cyan-400">Ctrl / Cmd + F</kbd>
          </div>
          <div className="flex justify-between rounded border border-slate-100 p-2 dark:border-[#1E2D45]">
            <span>All Editor &amp; Navigation Shortcuts</span>
            <kbd className="font-mono text-cyan-600 dark:text-cyan-400">Alt + K</kbd>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <h2 className="text-base font-semibold">Security &amp; Sandboxed Execution Model</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
          <li>Preview iframes run with <code>sandbox=&quot;allow-scripts allow-forms allow-modals&quot;</code> and strictly omit <code>allow-same-origin</code>, giving user code an opaque <code>null</code> origin isolated from parent storage and cookies.</li>
          <li>Communication between preview and IDE uses <code>window.postMessage</code> validated with a per-run nonce token.</li>
          <li>ZIP imports enforce size limits (10 MB compressed / 25 MB uncompressed), binary rejection, and path traversal filtering.</li>
          <li>Optional AI API keys remain strictly server-side behind <code>/api/ai/*</code> with rate limiting and payload validation.</li>
        </ul>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <h2 className="text-base font-semibold">Supported Languages &amp; Runtimes</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-[#1E2D45] dark:text-[#718096]">
                <th className="py-2 pr-4">Language</th>
                <th className="py-2 pr-4">Execution</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {ALL_LANGUAGES.map((lang) => (
                <tr key={lang.id} className="border-b border-slate-100 dark:border-[#101D30]">
                  <td className="py-2 pr-4 font-medium">{lang.label}</td>
                  <td className="py-2 pr-4">
                    {lang.executable ? (
                      <span className="text-emerald-600 dark:text-emerald-400">Supported</span>
                    ) : (
                      <span className="text-slate-500 dark:text-[#718096]">Highlight / Edit</span>
                    )}
                  </td>
                  <td className="py-2 text-slate-600 dark:text-[#A8B6C8]">{lang.runtimeDescription}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const settings = useIdeStore((s) => s.settings);
  const updateSettings = useIdeStore((s) => s.updateSettings);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 md:px-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">Settings</h1>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <h2 className="text-base font-semibold">Appearance &amp; Editor</h2>

        <div className="flex items-center justify-between text-xs">
          <div>
            <div className="font-medium">Color Theme</div>
            <div className="text-slate-500 dark:text-[#718096]">Switch between Dark Navy and Light surfaces</div>
          </div>
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#050B16]">
            <button
              type="button"
              onClick={() => void updateSettings({ theme: 'dark' })}
              className={`rounded px-3 py-1 font-medium ${settings.theme === 'dark' ? 'bg-cyan-600 text-white' : 'text-slate-600 dark:text-[#A8B6C8]'}`}
            >
              Dark
            </button>
            <button
              type="button"
              onClick={() => void updateSettings({ theme: 'light' })}
              className={`rounded px-3 py-1 font-medium ${settings.theme === 'light' ? 'bg-cyan-600 text-white' : 'text-slate-600 dark:text-[#A8B6C8]'}`}
            >
              Light
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <div>
            <div className="font-medium">Default Code Editor Engine</div>
            <div className="text-slate-500 dark:text-[#718096]">CodeMirror 6 is lightweight default; Monaco is lazy-loaded when selected</div>
          </div>
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#050B16]">
            <button
              type="button"
              onClick={() => void updateSettings({ editorEngine: 'codemirror' })}
              className={`rounded px-3 py-1 font-medium ${settings.editorEngine === 'codemirror' ? 'bg-cyan-600 text-white' : 'text-slate-600 dark:text-[#A8B6C8]'}`}
            >
              CodeMirror 6
            </button>
            <button
              type="button"
              onClick={() => void updateSettings({ editorEngine: 'monaco' })}
              className={`rounded px-3 py-1 font-medium ${settings.editorEngine === 'monaco' ? 'bg-cyan-600 text-white' : 'text-slate-600 dark:text-[#A8B6C8]'}`}
            >
              Monaco
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label htmlFor="set-font-size" className="font-medium">Editor Font Size (px)</label>
          <input
            id="set-font-size"
            type="number"
            min={11}
            max={22}
            value={settings.fontSize}
            onChange={(e) => void updateSettings({ fontSize: Number(e.target.value) || 14 })}
            className="w-20 rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <label htmlFor="set-tab-size" className="font-medium">Tab Indentation Size</label>
          <select
            id="set-tab-size"
            value={settings.tabSize}
            onChange={(e) => void updateSettings({ tabSize: Number(e.target.value) })}
            className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
          >
            <option value={2}>2 spaces</option>
            <option value={4}>4 spaces</option>
          </select>
        </div>

        <label className="flex items-center justify-between text-xs">
          <span className="font-medium">Line Numbers</span>
          <input
            type="checkbox"
            checked={settings.lineNumbers}
            onChange={(e) => void updateSettings({ lineNumbers: e.target.checked })}
          />
        </label>

        <label className="flex items-center justify-between text-xs">
          <span className="font-medium">Word Wrap</span>
          <input
            type="checkbox"
            checked={settings.wordWrap}
            onChange={(e) => void updateSettings({ wordWrap: e.target.checked })}
          />
        </label>

        <label className="flex items-center justify-between text-xs">
          <span className="font-medium">Auto-Run Web Preview (Debounced)</span>
          <input
            type="checkbox"
            checked={settings.autoRun}
            onChange={(e) => void updateSettings({ autoRun: e.target.checked })}
          />
        </label>

        <label className="flex items-center justify-between text-xs">
          <span className="font-medium">Auto-Save to Local IndexedDB</span>
          <input
            type="checkbox"
            checked={settings.autoSave}
            onChange={(e) => void updateSettings({ autoSave: e.target.checked })}
          />
        </label>
      </section>
    </div>
  );
};
