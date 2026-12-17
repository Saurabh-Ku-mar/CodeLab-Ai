import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FolderOpen,
  Layers,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  TEMPLATE_CATEGORIES,
  type ProjectQueryResult,
  type PublishedProject,
  type PublishedProjectSummary,
} from '../types/templates';
import { TemplatesView as StarterBlueprintsView } from './AppViews';
import { SandboxedProjectPreview } from './SandboxedProjectPreview';

interface PublishedTemplatesViewProps {
  onViewProject: (slug: string) => void;
  onLivePreview?: (slug: string) => void;
  isAdmin: boolean;
  onOpenAdmin?: () => void;
}

export const PublishedTemplatesView: React.FC<PublishedTemplatesViewProps> = ({
  onViewProject,
  onLivePreview,
  isAdmin,
  onOpenAdmin,
}) => {
  const [libraryMode, setLibraryMode] = useState<'published' | 'blueprints'>('published');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [technology, setTechnology] = useState<string>('All');
  const [sort, setSort] = useState<'latest' | 'oldest' | 'popular'>('latest');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<ProjectQueryResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [previewModalProject, setPreviewModalProject] = useState<PublishedProject | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (libraryMode !== 'published') return;
    let active = true;
    setLoading(true);
    setError(null);

    const qs = new URLSearchParams();
    if (query.trim()) qs.set('q', query.trim());
    if (category !== 'All') qs.set('category', category);
    if (technology !== 'All') qs.set('technology', technology);
    qs.set('sort', sort);
    qs.set('page', String(page));
    qs.set('limit', '9');

    fetch(`/api/templates?${qs.toString()}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load published templates.');
        return json as ProjectQueryResult;
      })
      .then((resData) => {
        if (!active) return;
        setData(resData);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load templates.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [libraryMode, query, category, technology, sort, page]);

  const openQuickPreview = async (item: PublishedProjectSummary) => {
    if (onLivePreview) {
      onLivePreview(item.slug);
      return;
    }
    setPreviewLoading(true);
    try {
      const res = await fetch(`/api/templates/${encodeURIComponent(item.slug)}`);
      const json = (await res.json()) as { project?: PublishedProject };
      if (res.ok && json.project) {
        setPreviewModalProject(json.project);
      }
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleQuickCopy = async (item: PublishedProjectSummary) => {
    try {
      const res = await fetch(`/api/templates/${encodeURIComponent(item.slug)}`);
      const json = (await res.json()) as { project?: PublishedProject };
      const proj = json.project;
      if (!proj) return;

      const combined = proj.htmlCode.trim()
        ? proj.htmlCode
        : proj.cssCode.trim()
          ? proj.cssCode
          : proj.jsCode;
      if (!combined.trim()) return;

      const { copyToClipboard } = await import('../lib/clipboard');
      const ok = await copyToClipboard(combined);
      if (ok) {
        setCopiedId(item.id);
        setTimeout(() => setCopiedId(null), 1800);
        void fetch(`/api/templates/${encodeURIComponent(item.slug)}/track`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ metric: 'copy' }),
        }).catch(() => undefined);
      }
    } catch {
      // Ignore copy failures
    }
  };

  const allCategories = ['All', ...TEMPLATE_CATEGORIES];
  const availableTechs = ['All', ...(data?.technologies || [])];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl dark:text-[#F1F5F9]">
            Project Templates Library
          </h1>
          <p className="mt-1 text-xs text-slate-600 md:text-sm dark:text-[#A8B6C8]">
            Explore interactive coding projects, test sandboxed live previews, copy clean HTML/CSS/JS source, or download full ZIP bundles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#1E2D45] dark:bg-[#091426]">
            <button
              type="button"
              onClick={() => setLibraryMode('published')}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                libraryMode === 'published'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                  : 'text-slate-600 dark:text-[#A8B6C8]'
              }`}
            >
              Published Projects
            </button>
            <button
              type="button"
              onClick={() => setLibraryMode('blueprints')}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                libraryMode === 'blueprints'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                  : 'text-slate-600 dark:text-[#A8B6C8]'
              }`}
            >
              IDE Starters (15)
            </button>
          </div>

          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[40px] rounded-lg bg-cyan-600 px-3.5 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              Manage in Admin
            </button>
          )}
        </div>
      </div>

      {libraryMode === 'blueprints' ? (
        <StarterBlueprintsView />
      ) : (
        <>
          {/* Search & Filters */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white/90 p-4 backdrop-blur-md dark:border-[#1E2D45] dark:bg-[#091426]/85">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 md:col-span-6 dark:border-[#1E2D45] dark:bg-[#050B16]">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search projects by title, description, or technology..."
                  className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F1F5F9]"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  value={technology}
                  onChange={(e) => {
                    setTechnology(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by technology"
                  className="h-full min-h-[38px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9]"
                >
                  {availableTechs.map((t) => (
                    <option key={t} value={t}>
                      {t === 'All' ? 'All Technologies' : t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as 'latest' | 'oldest' | 'popular');
                    setPage(1);
                  }}
                  aria-label="Sort templates"
                  className="h-full min-h-[38px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9]"
                >
                  <option value="latest">Sort: Latest</option>
                  <option value="oldest">Sort: Oldest</option>
                  {data?.hasPopularityData && <option value="popular">Sort: Most Popular</option>}
                </select>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {allCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setPage(1);
                  }}
                  className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    category === cat
                      ? 'bg-cyan-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-cyan-500/40 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#A8B6C8]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Grid */}
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426]"
                >
                  <div className="aspect-[16/10] animate-pulse bg-slate-200 dark:bg-[#101D30]" />
                  <div className="space-y-3 p-5">
                    <div className="h-3 w-24 animate-pulse rounded bg-slate-200 dark:bg-[#101D30]" />
                    <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-[#101D30]" />
                    <div className="h-10 w-full animate-pulse rounded bg-slate-200 dark:bg-[#101D30]" />
                  </div>
                </div>
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white/90 px-6 py-14 text-center dark:border-[#1E2D45] dark:bg-[#091426]/85">
              <FolderOpen className="mx-auto h-10 w-10 text-slate-400" />
              <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                No Published Projects Found
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                {query || category !== 'All' || technology !== 'All'
                  ? 'No published projects matched your current search or filter criteria.'
                  : 'Projects published from the Administrator Dashboard will appear here automatically. You can also explore the 15 built-in IDE Starter Blueprints.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {(query || category !== 'All' || technology !== 'All') && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setCategory('All');
                      setTechnology('All');
                      setPage(1);
                    }}
                    className="min-h-[38px] rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9]"
                  >
                    Clear Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLibraryMode('blueprints')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Browse 15 IDE Starters</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {data.items.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white/90 backdrop-blur-md transition-colors hover:border-cyan-500/50 dark:border-[#1E2D45] dark:bg-[#091426]/85"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => onViewProject(item.slug)}
                        className="block aspect-[16/10] w-full overflow-hidden border-b border-slate-200 bg-slate-100 text-left dark:border-[#1E2D45] dark:bg-[#050B16]"
                      >
                        {item.thumbnailUrl && !failedImages[item.id] ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={`${item.title} preview`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#091426] via-[#101D30] to-[#050B16] p-4 text-center">
                            <Layers className="h-6 w-6 text-cyan-400" />
                            <span className="text-xs font-semibold text-[#F1F5F9]">
                              {item.title}
                            </span>
                            <span className="text-[11px] text-[#718096]">{item.category}</span>
                          </div>
                        )}
                      </button>

                      <div className="space-y-2.5 p-5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#718096]">
                          <span className="font-medium text-cyan-600 dark:text-cyan-400">
                            {item.category}
                          </span>
                          <span className="tabular-nums">
                            {new Date(item.publishedAt || item.createdAt).toLocaleDateString()}
                          </span>
                        </div>

                        <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                          <button
                            type="button"
                            onClick={() => onViewProject(item.slug)}
                            className="text-left hover:text-cyan-600 dark:hover:text-cyan-400"
                          >
                            {item.title}
                          </button>
                        </h2>

                        <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                          {item.description}
                        </p>

                        {item.technologies.length > 0 && (
                          <div className="font-mono text-[11px] text-slate-500 dark:text-[#718096]">
                            {item.technologies.join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 dark:border-[#1E2D45]">
                      <button
                        type="button"
                        onClick={() => onViewProject(item.slug)}
                        className="inline-flex min-h-[34px] items-center gap-1 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400 whitespace-nowrap"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View Project</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openQuickPreview(item)}
                          disabled={previewLoading}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30] whitespace-nowrap"
                        >
                          <Play className="h-3 w-3 text-cyan-500" />
                          <span>Live Preview</span>
                        </button>

                        {(item.hasHtml || item.hasCss || item.hasJs) && (
                          <button
                            type="button"
                            onClick={() => void handleQuickCopy(item)}
                            title="Copy primary source code"
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30] whitespace-nowrap"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy Code</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {/* Pagination */}
              {data.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs dark:border-[#1E2D45]">
                  <span className="tabular-nums text-slate-600 dark:text-[#A8B6C8]">
                    Showing page {data.page} of {data.totalPages} ({data.total} projects)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={data.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-3 font-medium disabled:opacity-40 dark:border-[#1E2D45]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Previous</span>
                    </button>
                    <button
                      type="button"
                      disabled={data.page >= data.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-3 font-medium disabled:opacity-40 dark:border-[#1E2D45]"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Quick Live Preview Modal */}
      {previewModalProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Live preview: ${previewModalProject.title}`}
        >
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-[#1E2D45] dark:bg-[#091426]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
                  {previewModalProject.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
                  {previewModalProject.category} · {previewModalProject.technologies.join(' · ')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const targetSlug = previewModalProject.slug;
                    setPreviewModalProject(null);
                    onViewProject(targetSlug);
                  }}
                  className="min-h-[36px] rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  View Source &amp; Details
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewModalProject(null)}
                  aria-label="Close live preview modal"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <SandboxedProjectPreview
              title={previewModalProject.title}
              htmlCode={previewModalProject.htmlCode}
              cssCode={previewModalProject.cssCode}
              jsCode={previewModalProject.jsCode}
              demoUrl={previewModalProject.demoUrl}
              minHeightClass="h-[60vh]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
