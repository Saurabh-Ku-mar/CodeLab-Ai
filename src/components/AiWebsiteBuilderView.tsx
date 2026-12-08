import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, FileCode2, FolderPlus, Loader2, Sparkles, Wand2 } from 'lucide-react';
import { detectLanguageFromPath } from '../lib/languages';
import { useIdeStore } from '../store/useIdeStore';
import type { Project, ProjectFile } from '../types/ide';
import { AiAssistantPanel } from './AiAssistantPanel';

interface AiStatusInfo {
  configured: boolean;
  provider: string;
  model: string;
  providers?: Array<{ id: string; configured: boolean; model: string }>;
}

interface GeneratedSiteResult {
  summary: string;
  explanation: string;
  generatedFiles?: Array<{ path: string; content: string }>;
  notes?: string[];
  model: string;
  provider: string;
}

export const AiWebsiteBuilderView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const applyFilesBatch = useIdeStore((s) => s.applyFilesBatch);
  const upsertExternalProject = useIdeStore((s) => s.upsertExternalProject);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);

  const [tab, setTab] = useState<'website' | 'assistant'>('website');
  const [status, setStatus] = useState<AiStatusInfo | null>(null);
  const [provider, setProvider] = useState<'auto' | 'gemini' | 'openai'>('auto');
  const [siteName, setSiteName] = useState('AI Generated Website');
  const [prompt, setPrompt] = useState(
    'Build a responsive SaaS landing page for a privacy-focused developer analytics platform with dark navy theme, feature grid, pricing toggle, and accessible contact form.'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedSiteResult | null>(null);
  const [selectedPreviewPath, setSelectedPreviewPath] = useState<string>('');
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AiStatusInfo | null) => {
        if (d) setStatus(d);
      })
      .catch(() => undefined);
  }, []);

  const handleGenerateSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setAppliedNotice(null);

    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate-website',
          prompt: prompt.trim(),
          provider,
          projectFiles: activeProject?.files.slice(0, 6).map((f) => ({
            path: f.path,
            language: f.language,
            content: f.content.slice(0, 2000),
          })),
        }),
      });
      const data = (await res.json()) as GeneratedSiteResult & { error?: string };
      if (!res.ok) throw new Error(data.error || 'AI generation failed.');
      setResult(data);
      setSelectedPreviewPath(data.generatedFiles?.[0]?.path || '');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyToActive = async () => {
    if (!result?.generatedFiles?.length) return;
    await applyFilesBatch(result.generatedFiles);
    setAppliedNotice(`Applied ${result.generatedFiles.length} generated files to "${activeProject?.name}".`);
    setActiveSection('playground');
  };

  const handleCreateNewProject = async () => {
    if (!result?.generatedFiles?.length) return;
    const now = Date.now();
    const files: ProjectFile[] = result.generatedFiles.map((f, idx) => ({
      id: `ai_${now}_${idx}`,
      name: f.path.split('/').pop() || f.path,
      path: f.path,
      content: f.content,
      language: detectLanguageFromPath(f.path),
      updatedAt: now,
    }));
    const entryHtml =
      files.find((f) => f.path.toLowerCase() === 'index.html')?.path ||
      files.find((f) => f.language === 'html')?.path;
    const firstPath = entryHtml || files[0]?.path || '';

    const proj: Project = {
      id: `proj_ai_${now}`,
      name: siteName.trim() || 'AI Website',
      description: result.summary,
      templateId: 'ai-generated',
      createdAt: now,
      updatedAt: now,
      files,
      folders: [],
      openTabs: firstPath ? [firstPath] : [],
      activeFilePath: firstPath,
      entryHtmlPath: entryHtml,
      runtimeMode: entryHtml ? 'web' : 'js-worker',
    };
    await upsertExternalProject(proj, 'playground');
  };

  const previewFile = result?.generatedFiles?.find((f) => f.path === selectedPreviewPath);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
            <Sparkles className="h-4 w-4" />
            <span className="text-xs font-semibold">AI Studio</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
            AI Website Builder &amp; Code Assistant
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
            Generate multi-file websites or inspect single-file diffs, SEO audits, and security recommendations before applying changes.
          </p>
        </div>

        <div className="flex rounded-lg bg-slate-200/70 p-1 text-xs dark:bg-[#091426]">
          <button
            type="button"
            onClick={() => setTab('website')}
            className={`rounded-md px-3.5 py-1.5 font-medium ${
              tab === 'website'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                : 'text-slate-600 dark:text-[#A8B6C8]'
            }`}
          >
            Full Website Generator
          </button>
          <button
            type="button"
            onClick={() => setTab('assistant')}
            className={`rounded-md px-3.5 py-1.5 font-medium ${
              tab === 'assistant'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                : 'text-slate-600 dark:text-[#A8B6C8]'
            }`}
          >
            File Assistant &amp; Diff
          </button>
        </div>
      </div>

      {tab === 'assistant' ? (
        <div className="h-[640px] overflow-hidden rounded-xl border border-slate-200 dark:border-[#1E2D45]">
          <AiAssistantPanel />
        </div>
      ) : (
        <div className="space-y-5">
          {status && !status.configured && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
              No server-side AI provider key is configured (<code className="font-mono">GEMINI_API_KEY</code> or optional <code className="font-mono">OPENAI_API_KEY</code>). Visual Builder, Templates, Code Editor, Python, and Quality Scanners remain fully available locally.
            </div>
          )}

          <form
            onSubmit={handleGenerateSite}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-medium">Project Name</label>
                <input
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium">AI Provider Adapter</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as 'auto' | 'gemini' | 'openai')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]"
                >
                  <option value="auto">Auto ({status?.model || 'default'})</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI-Compatible</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-medium">Describe the website or app to generate</label>
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-[#718096]">
                Generated files are shown for inspection before modifying any project.
              </span>
              <button
                type="submit"
                disabled={loading || !prompt.trim()}
                className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-5 py-2 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                <span>{loading ? 'Generating Files...' : 'Generate Multi-File Website'}</span>
              </button>
            </div>
          </form>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {appliedNotice && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-300">
              {appliedNotice}
            </div>
          )}

          {result && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">{result.summary}</div>
                  <p className="mt-1 text-slate-600 dark:text-[#A8B6C8]">{result.explanation}</p>
                </div>
                {result.generatedFiles && result.generatedFiles.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCreateNewProject()}
                      className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 font-semibold text-white hover:bg-cyan-500"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>Create New Project ({result.generatedFiles.length} files)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleApplyToActive()}
                      className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 px-3.5 py-2 font-semibold text-cyan-700 hover:bg-cyan-500/10 dark:text-cyan-300"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Merge into Current Project</span>
                    </button>
                  </div>
                )}
              </div>

              {result.generatedFiles && result.generatedFiles.length > 0 && (
                <div className="grid gap-3 lg:grid-cols-4">
                  <div className="space-y-1 rounded-lg border border-slate-200 p-2 dark:border-[#1E2D45]">
                    {result.generatedFiles.map((f) => (
                      <button
                        key={f.path}
                        type="button"
                        onClick={() => setSelectedPreviewPath(f.path)}
                        className={`flex w-full items-center gap-1.5 rounded px-2.5 py-1.5 text-left font-mono text-[11px] ${
                          selectedPreviewPath === f.path
                            ? 'bg-cyan-500/15 font-semibold text-cyan-700 dark:text-cyan-300'
                            : 'hover:bg-slate-100 dark:hover:bg-[#101D30]'
                        }`}
                      >
                        <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{f.path}</span>
                      </button>
                    ))}
                  </div>
                  <div className="lg:col-span-3">
                    <pre className="max-h-80 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                      {previewFile?.content || ''}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
