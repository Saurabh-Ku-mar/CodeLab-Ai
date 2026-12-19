import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Download,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Loader2,
  Plus,
  RefreshCw,
  Rocket,
  UploadCloud,
} from 'lucide-react';
import { detectLanguageFromPath } from '../lib/languages';
import { exportProjectToZip, triggerBlobDownload } from '../lib/zip';
import { useAuthStore } from '../store/useAuthStore';
import { useIdeStore } from '../store/useIdeStore';
import type { Project, ProjectFile } from '../types/ide';

interface GitHubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  private: boolean;
  defaultBranch: string;
  htmlUrl: string;
  updatedAt: string;
}

interface GitHubCommitSummary {
  sha: string;
  message: string;
  author: string;
  date: string;
}

export const GitHubIntegrationsView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const upsertExternalProject = useIdeStore((s) => s.upsertExternalProject);
  const recordAudit = useAuthStore((s) => s.recordAudit);

  // Kept strictly in React state memory (never written to localStorage)
  const [ghToken, setGhToken] = useState('');
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [ghUser, setGhUser] = useState<{ login: string; avatarUrl?: string } | null>(null);
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepoSummary | null>(null);
  const [commits, setCommits] = useState<GitHubCommitSummary[]>([]);
  const [newRepoName, setNewRepoName] = useState('');
  const [commitMsg, setCommitMsg] = useState('Update project from CodeLab AI');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmPushOpen, setConfirmPushOpen] = useState(false);

  useEffect(() => {
    fetch('/api/github/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { oauthConfigured?: boolean } | null) => {
        if (d) setOauthConfigured(Boolean(d.oauthConfigured));
      })
      .catch(() => undefined);

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'CODELAB_GITHUB_OAUTH' && typeof event.data.token === 'string') {
        setGhToken(event.data.token);
        void loadRepos(event.data.token);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadRepos = async (tokenOverride?: string) => {
    const token = (tokenOverride ?? ghToken).trim();
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/github/repos', {
        headers: { 'X-GitHub-Token': token },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'GitHub lookup failed.');
      setGhUser(data.user);
      setRepos(data.repos || []);
      recordAudit('github.connect', 'integration', data.user?.login);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to connect to GitHub.');
    } finally {
      setLoading(false);
    }
  };

  const startGitHubOAuth = async () => {
    setError(null);
    try {
      const res = await fetch('/api/github/oauth-url');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'OAuth unavailable.');
      window.open(data.url, 'codelab_github_oauth', 'width=600,height=700');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not open GitHub OAuth.');
    }
  };

  const handleImportRepo = async (repo: GitHubRepoSummary) => {
    if (!ghToken.trim()) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const [owner, name] = repo.fullName.split('/');
      const res = await fetch(
        `/api/github/repo/files?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(name)}&branch=${encodeURIComponent(repo.defaultBranch)}`,
        { headers: { 'X-GitHub-Token': ghToken.trim() } }
      );
      const data = (await res.json()) as {
        files?: Array<{ path: string; content: string }>;
        commits?: GitHubCommitSummary[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Import failed.');

      const now = Date.now();
      const files: ProjectFile[] = (data.files || []).map((f, idx) => ({
        id: `gh_${now}_${idx}`,
        name: f.path.split('/').pop() || f.path,
        path: f.path,
        content: f.content,
        language: detectLanguageFromPath(f.path),
        updatedAt: now,
      }));
      if (files.length === 0) throw new Error('No readable text files found in repository.');

      const entryHtml =
        files.find((f) => f.path.toLowerCase() === 'index.html')?.path ||
        files.find((f) => f.language === 'html')?.path;
      const firstPath = entryHtml || files[0].path;

      const project: Project = {
        id: `proj_gh_${now}`,
        name: repo.name,
        description: `Imported from GitHub (${repo.fullName})`,
        templateId: 'github',
        createdAt: now,
        updatedAt: now,
        files,
        folders: [],
        openTabs: [firstPath],
        activeFilePath: firstPath,
        entryHtmlPath: entryHtml,
        runtimeMode: entryHtml ? 'web' : files.some((f) => f.language === 'python') ? 'python' : 'js-worker',
      };
      setSelectedRepo(repo);
      setCommits(data.commits || []);
      await upsertExternalProject(project, 'playground');
      recordAudit('github.import', 'project', repo.fullName);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Repository import failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ghToken.trim() || !newRepoName.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/github/repos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-GitHub-Token': ghToken.trim(),
        },
        body: JSON.stringify({ name: newRepoName.trim(), privateRepo: false }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Repository creation failed.');
      setNewRepoName('');
      setNotice(`Created GitHub repository ${data.fullName}`);
      await loadRepos();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Create repo failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePushConfirmed = async () => {
    if (!ghToken.trim() || !selectedRepo || !activeProject) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    setConfirmPushOpen(false);
    try {
      const [owner, repo] = selectedRepo.fullName.split('/');
      const res = await fetch('/api/github/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-GitHub-Token': ghToken.trim(),
        },
        body: JSON.stringify({
          owner,
          repo,
          branch: selectedRepo.defaultBranch || 'main',
          message: commitMsg.trim() || 'Update from CodeLab AI',
          files: activeProject.files.map((f) => ({ path: f.path, content: f.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Push failed.');
      setNotice(`Pushed ${data.filesPushed} files to ${selectedRepo.fullName} (commit ${data.sha}).`);
      recordAudit('github.push', 'repository', `${selectedRepo.fullName}@${data.sha}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'GitHub push failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div>
        <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
          <FolderGit2 className="h-4 w-4" />
          <span className="text-xs font-semibold">Version Control &amp; Integrations</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
          GitHub Integration
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
          Connect with GitHub OAuth or a session-memory Personal Access Token to import repositories, inspect commits, create repos, and push project files.
        </p>
      </div>

      {/* Token / OAuth Bar */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap items-center gap-2">
          {oauthConfigured && (
            <button
              type="button"
              onClick={() => void startGitHubOAuth()}
              className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 dark:bg-cyan-600 dark:hover:bg-cyan-500"
            >
              Sign in with GitHub OAuth
            </button>
          )}
          <input
            type="password"
            value={ghToken}
            onChange={(e) => setGhToken(e.target.value)}
            placeholder="Paste fine-grained GitHub PAT (held in memory only)"
            className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
          />
          <button
            type="button"
            disabled={!ghToken.trim() || loading}
            onClick={() => void loadRepos()}
            className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white hover:bg-cyan-500 disabled:opacity-40"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Connect &amp; Load Repos</span>
          </button>
        </div>
        {ghUser && (
          <div className="text-emerald-600 dark:text-emerald-400">
            Connected as <span className="font-mono font-semibold">@{ghUser.login}</span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {ghUser && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Repo List + Create */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 text-xs lg:col-span-2 dark:border-[#1E2D45] dark:bg-[#091426]">
            <form onSubmit={handleCreateRepo} className="flex gap-2">
              <input
                value={newRepoName}
                onChange={(e) => setNewRepoName(e.target.value)}
                placeholder="New repository name (e.g. my-codelab-site)"
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
              />
              <button
                type="submit"
                disabled={!newRepoName.trim() || loading}
                className="flex items-center gap-1 rounded-lg border border-cyan-500 px-3 py-2 font-semibold text-cyan-700 hover:bg-cyan-500/10 disabled:opacity-40 dark:text-cyan-300"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Repo</span>
              </button>
            </form>

            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-[#1E2D45] dark:border-[#1E2D45]">
              {repos.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {r.fullName}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                      <GitBranch className="h-3 w-3" />
                      <span>{r.defaultBranch}</span>
                      <span>· {r.private ? 'Private' : 'Public'}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedRepo(r)}
                      className={`rounded-lg border px-2.5 py-1.5 font-medium ${
                        selectedRepo?.id === r.id
                          ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300'
                          : 'border-slate-200 dark:border-[#1E2D45]'
                      }`}
                    >
                      Select Target
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleImportRepo(r)}
                      className="rounded-lg bg-cyan-600 px-3 py-1.5 font-semibold text-white hover:bg-cyan-500"
                    >
                      Import to IDE
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Push Panel & Commit History */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
            <h2 className="text-sm font-semibold">Push Active Project</h2>
            {selectedRepo ? (
              <div className="space-y-3">
                <div className="rounded-lg bg-slate-50 p-2.5 font-mono dark:bg-[#050B16]">
                  Target: {selectedRepo.fullName} ({selectedRepo.defaultBranch})
                </div>
                <div>
                  <label className="mb-1 block font-medium">Commit Message</label>
                  <input
                    value={commitMsg}
                    onChange={(e) => setCommitMsg(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                  />
                </div>
                {!confirmPushOpen ? (
                  <button
                    type="button"
                    disabled={!activeProject || loading}
                    onClick={() => setConfirmPushOpen(true)}
                    className="w-full rounded-lg bg-cyan-600 py-2 font-semibold text-white hover:bg-cyan-500"
                  >
                    Review &amp; Push {activeProject?.files.length || 0} Files
                  </button>
                ) : (
                  <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
                    <p className="font-medium">
                      Confirm committing {activeProject?.files.length} files to {selectedRepo.fullName}/{selectedRepo.defaultBranch}?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handlePushConfirmed()}
                        className="flex-1 rounded bg-cyan-600 py-1.5 font-semibold text-white"
                      >
                        Confirm Push
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmPushOpen(false)}
                        className="rounded border border-slate-300 px-3 py-1.5 dark:border-[#1E2D45]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-slate-500 dark:text-[#718096]">
                Select a repository on the left to commit &amp; push active project files.
              </p>
            )}

            {commits.length > 0 && (
              <div className="border-t border-slate-200 pt-3 dark:border-[#1E2D45]">
                <h3 className="mb-2 font-semibold">Recent Commits</h3>
                <div className="space-y-1.5">
                  {commits.map((c) => (
                    <div key={c.sha} className="rounded border border-slate-100 p-2 dark:border-[#101D30]">
                      <div className="font-medium">{c.message}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                        {c.sha} · {c.author}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const DeploymentsView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const createFile = useIdeStore((s) => s.createFile);
  const recordAudit = useAuthStore((s) => s.recordAudit);

  const [vercelToken, setVercelToken] = useState('');
  const [projectName, setProjectName] = useState(
    () => activeProject?.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'codelab-site'
  );
  const [target, setTarget] = useState<'preview' | 'production'>('preview');
  const [deploying, setDeploying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deployment, setDeployment] = useState<{
    id: string;
    url: string | null;
    inspectorUrl: string | null;
    readyState: string;
    logs?: string[];
  } | null>(null);
  const [confirmDeploy, setConfirmDeploy] = useState(false);

  const handleDeploy = async () => {
    if (!activeProject || !vercelToken.trim()) return;
    setDeploying(true);
    setError(null);
    setConfirmDeploy(false);
    try {
      const slug = projectName.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'codelab-site';
      const res = await fetch('/api/deploy/vercel/deploy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Vercel-Token': vercelToken.trim(),
        },
        body: JSON.stringify({
          projectName: slug,
          target,
          files: activeProject.files.map((f) => ({ path: f.path, content: f.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Deployment failed.');
      setDeployment(data);
      recordAudit('vercel.deploy', 'deployment', `${slug} (${target})`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Vercel deployment request failed.');
    } finally {
      setDeploying(false);
    }
  };

  const handlePollStatus = async () => {
    if (!deployment?.id || !vercelToken.trim()) return;
    try {
      const res = await fetch(`/api/deploy/vercel/deployments/${deployment.id}`, {
        headers: { 'X-Vercel-Token': vercelToken.trim() },
      });
      const data = await res.json();
      if (res.ok) setDeployment(data);
    } catch {
      // ignore transient poll error
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div>
        <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
          <Rocket className="h-4 w-4" />
          <span className="text-xs font-semibold">Hosting &amp; Publishing</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
          Deployments
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
          Publish active project files directly to your Vercel account using a session-memory API token, or export production deployment configs.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Vercel Live Deployment */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <UploadCloud className="h-4 w-4 text-cyan-500" />
            <span>Deploy to Vercel</span>
          </h2>

          <div>
            <label className="mb-1 block font-medium">Vercel API Token (Memory Only)</label>
            <input
              type="password"
              value={vercelToken}
              onChange={(e) => setVercelToken(e.target.value)}
              placeholder="Paste personal Vercel access token"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium">Vercel Project Slug</label>
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Target Environment</label>
              <select
                value={target}
                onChange={(e) => setTarget(e.target.value as 'preview' | 'production')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
              >
                <option value="preview">Preview</option>
                <option value="production">Production</option>
              </select>
            </div>
          </div>

          {!confirmDeploy ? (
            <button
              type="button"
              disabled={!vercelToken.trim() || !activeProject || deploying}
              onClick={() => setConfirmDeploy(true)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 py-2.5 font-semibold text-white hover:bg-cyan-500 disabled:opacity-40"
            >
              {deploying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Deploy {activeProject?.files.length || 0} Files to Vercel</span>
            </button>
          ) : (
            <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
              <p className="font-medium">
                Confirm uploading {activeProject?.files.length} files to Vercel ({target})?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleDeploy()}
                  className="flex-1 rounded bg-cyan-600 py-1.5 font-semibold text-white"
                >
                  Confirm Deploy
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeploy(false)}
                  className="rounded border border-slate-300 px-3 py-1.5 dark:border-[#1E2D45]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {deployment && (
            <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Status: {deployment.readyState}</span>
                <button
                  type="button"
                  onClick={() => void handlePollStatus()}
                  className="flex items-center gap-1 text-cyan-600 hover:underline dark:text-cyan-300"
                >
                  <RefreshCw className="h-3 w-3" /> Refresh
                </button>
              </div>
              {deployment.url && (
                <a
                  href={deployment.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 font-mono text-cyan-700 underline dark:text-cyan-300"
                >
                  <span>{deployment.url}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {deployment.logs && deployment.logs.length > 0 && (
                <pre className="max-h-36 overflow-auto rounded bg-slate-950 p-2 font-mono text-[10px] text-slate-300">
                  {deployment.logs.join('\n')}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Hosting Config & Portable Export */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="text-sm font-semibold">Portable Deployment Adapters</h2>
          <p className="text-slate-600 dark:text-[#A8B6C8]">
            Generate standard hosting configuration files directly in your project or download a clean archive for Cloudflare Pages, Netlify, GitHub Pages, or Docker.
          </p>

          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() =>
                createFile(
                  'vercel.json',
                  JSON.stringify(
                    {
                      $schema: 'https://openapi.vercel.sh/vercel.json',
                      headers: [
                        {
                          source: '/(.*)',
                          headers: [
                            { key: 'X-Content-Type-Options', value: 'nosniff' },
                            { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                          ],
                        },
                      ],
                    },
                    null,
                    2
                  )
                )
              }
              className="rounded-lg border border-slate-200 p-3 text-left hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <div className="font-semibold">+ Add vercel.json</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Security headers &amp; routing config</div>
            </button>

            <button
              type="button"
              onClick={() =>
                createFile(
                  'Dockerfile',
                  `FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nEXPOSE 8000\nCMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]\n`
                )
              }
              className="rounded-lg border border-slate-200 p-3 text-left hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <div className="font-semibold">+ Add Python Dockerfile</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Python 3.12 + uvicorn container</div>
            </button>

            <button
              type="button"
              onClick={() =>
                createFile(
                  'requirements.txt',
                  `fastapi>=0.115.0\nuvicorn[standard]>=0.30.0\npydantic>=2.8.0\n`
                )
              }
              className="rounded-lg border border-slate-200 p-3 text-left hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <div className="font-semibold">+ Add requirements.txt</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Pinned Python runtime dependencies</div>
            </button>

            <button
              type="button"
              onClick={() => createFile('runtime.txt', 'python-3.12.7\n')}
              className="rounded-lg border border-slate-200 p-3 text-left hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <div className="font-semibold">+ Add runtime.txt</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Python version pin for PaaS hosts</div>
            </button>

            <button
              type="button"
              onClick={() =>
                createFile('Procfile', 'web: uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}\n')
              }
              className="rounded-lg border border-slate-200 p-3 text-left hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <div className="font-semibold">+ Add Procfile</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Railway / Render / Heroku start command</div>
            </button>

            <button
              type="button"
              onClick={() =>
                createFile(
                  'pyproject.toml',
                  `[project]\nname = "codelab-python-app"\nversion = "0.1.0"\nrequires-python = ">=3.11"\n\n[tool.ruff]\nline-length = 100\n\n[tool.mypy]\nstrict = false\n`
                )
              }
              className="rounded-lg border border-slate-200 p-3 text-left hover:border-cyan-500 dark:border-[#1E2D45]"
            >
              <div className="font-semibold">+ Add pyproject.toml</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Ruff &amp; mypy project config</div>
            </button>
          </div>

          <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-800 dark:text-amber-200">
            <strong>Python Hosting Note:</strong> Static Vercel hosting cannot run persistent Python servers (like long-running FastAPI/uvicorn processes). Use the generated Dockerfile / Procfile to deploy Python backends to Docker, Railway, Fly.io, Render, or a VPS.
          </div>

          <button
            type="button"
            disabled={!activeProject}
            onClick={async () => {
              if (!activeProject) return;
              const blob = await exportProjectToZip(activeProject);
              triggerBlobDownload(blob, `${activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zip`);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 py-2.5 font-semibold text-cyan-700 hover:bg-cyan-500/10 dark:text-cyan-300"
          >
            <Download className="h-4 w-4" />
            <span>Export Production Bundle (.zip)</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const AnalyticsView: React.FC = () => {
  const projects = useIdeStore((s) => s.projects);
  const auditLogs = useAuthStore((s) => s.auditLogs);

  const stats = useMemo(() => {
    let totalFiles = 0;
    let totalBytes = 0;
    const langCounts = new Map<string, number>();

    for (const p of projects) {
      totalFiles += p.files.length;
      for (const f of p.files) {
        totalBytes += new TextEncoder().encode(f.content).byteLength;
        langCounts.set(f.language, (langCounts.get(f.language) || 0) + 1);
      }
    }
    return {
      totalProjects: projects.length,
      totalFiles,
      totalKb: (totalBytes / 1024).toFixed(1),
      topLanguages: Array.from(langCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    };
  }, [projects]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div>
        <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
          <BarChart3 className="h-4 w-4" />
          <span className="text-xs font-semibold">Workspace Telemetry &amp; Audit Trail</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
          Analytics &amp; Fair-Use Limits
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
          Real workspace metrics from IndexedDB and session security audit events.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500">Local Projects</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{stats.totalProjects}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500">Total Managed Files</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{stats.totalFiles}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500">Source Storage Used</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{stats.totalKb} KB</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="mb-3 text-sm font-semibold">Language Distribution</h2>
          <div className="space-y-2">
            {stats.topLanguages.map(([lang, count]) => (
              <div key={lang} className="flex items-center justify-between">
                <span className="font-mono uppercase">{lang}</span>
                <span className="font-mono text-cyan-600 dark:text-cyan-400">{count} files</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="mb-3 text-sm font-semibold">Free Platform Guardrails</h2>
          <ul className="space-y-1.5 text-slate-600 dark:text-[#A8B6C8]">
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Server API rate limit: 60 requests / minute per IP</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Share snapshot cap: 512 KB / 60 files</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> ZIP import limit: 10 MB compressed / 25 MB uncompressed</li>
          </ul>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Activity className="h-4 w-4 text-cyan-500" />
          <span>Session Audit Log ({auditLogs.length})</span>
        </h2>
        {auditLogs.length === 0 ? (
          <p className="text-slate-500 dark:text-[#718096]">No cloud, GitHub, or deployment actions recorded in this session yet.</p>
        ) : (
          <div className="space-y-1.5 font-mono text-[11px]">
            {auditLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap justify-between border-b border-slate-100 pb-1 dark:border-[#101D30]">
                <span>
                  <strong className="text-cyan-500">{log.action}</strong> · {log.resource}
                  {log.detail ? ` (${log.detail})` : ''}
                </span>
                <span className="text-slate-500">{new Date(log.timestamp).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
