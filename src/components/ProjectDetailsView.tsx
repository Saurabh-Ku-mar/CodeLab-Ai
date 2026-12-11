import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Calendar, Code2, ExternalLink, Eye, FolderOpen, Layers, Play, User } from 'lucide-react';
import { applyRouteSeo } from '../lib/seoHead';
import { detectLanguageFromPath } from '../lib/languages';
import { useIdeStore } from '../store/useIdeStore';
import type { PublishedProject } from '../types/templates';
import { SandboxedProjectPreview } from './SandboxedProjectPreview';
import { SourceCodeViewer } from './SourceCodeViewer';

interface ProjectDetailsViewProps {
  slug: string;
  initialProject?: PublishedProject | null;
  initialViewMode?: 'split' | 'preview' | 'source';
  onOpenLivePreview: (project: PublishedProject) => void;
  onBackToTemplates: () => void;
}

export const ProjectDetailsView: React.FC<ProjectDetailsViewProps> = ({
  slug,
  initialProject = null,
  initialViewMode = 'split',
  onOpenLivePreview,
  onBackToTemplates,
}) => {
  const upsertExternalProject = useIdeStore((s) => s.upsertExternalProject);
  const cachedMatch =
    initialProject && initialProject.slug === slug ? initialProject : null;

  const [project, setProject] = useState<PublishedProject | null>(cachedMatch);
  const [loading, setLoading] = useState(!cachedMatch);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [viewMode, setViewMode] = useState<'split' | 'preview' | 'source'>(initialViewMode);
  const sourceSectionRef = useRef<HTMLElement | null>(null);
  const previewSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setViewMode(initialViewMode);
    if (initialViewMode === 'source') {
      window.setTimeout(() => {
        sourceSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, [initialViewMode, slug]);

  useEffect(() => {
    if (cachedMatch) {
      setProject(cachedMatch);
      setLoading(false);
      setError(null);
      setImgFailed(false);
      applyRouteSeo({
        title: `${cachedMatch.title} — CodeLab AI Templates`,
        description: cachedMatch.description,
        canonicalPath: `/templates/${cachedMatch.slug}`,
        robots: 'index, follow',
        imageUrl: cachedMatch.thumbnailUrl || undefined,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'SoftwareSourceCode',
          name: cachedMatch.title,
          description: cachedMatch.description,
          programmingLanguage: cachedMatch.technologies,
          author: { '@type': 'Person', name: cachedMatch.authorName },
          datePublished: cachedMatch.publishedAt || cachedMatch.createdAt,
        },
      });
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    setImgFailed(false);

    fetch(`/api/templates/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        const data = (await res.json()) as { project?: PublishedProject; error?: string };
        if (!res.ok || !data.project) {
          throw new Error(data.error || 'Project template not found.');
        }
        return data.project;
      })
      .then((proj) => {
        if (!active) return;
        setProject(proj);
        setLoading(false);
        applyRouteSeo({
          title: `${proj.title} — CodeLab AI Templates`,
          description: proj.description,
          canonicalPath: `/templates/${proj.slug}`,
          robots: 'index, follow',
          imageUrl: proj.thumbnailUrl || undefined,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'SoftwareSourceCode',
            name: proj.title,
            description: proj.description,
            programmingLanguage: proj.technologies,
            author: { '@type': 'Person', name: proj.authorName },
            datePublished: proj.publishedAt || proj.createdAt,
          },
        });
        void fetch(`/api/templates/${encodeURIComponent(proj.slug)}/track`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ metric: 'view' }),
        }).catch(() => undefined);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load template.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, cachedMatch]);

  const handleOpenInIde = async () => {
    if (!project) return;
    const now = Date.now();
    const files = [
      project.htmlCode.trim()
        ? {
            id: `tpl_html_${now}`,
            name: 'index.html',
            path: 'index.html',
            language: detectLanguageFromPath('index.html'),
            content: project.htmlCode,
            updatedAt: now,
          }
        : null,
      project.cssCode.trim()
        ? {
            id: `tpl_css_${now}`,
            name: 'styles.css',
            path: 'styles.css',
            language: detectLanguageFromPath('styles.css'),
            content: project.cssCode,
            updatedAt: now,
          }
        : null,
      project.jsCode.trim()
        ? {
            id: `tpl_js_${now}`,
            name: 'script.js',
            path: 'script.js',
            language: detectLanguageFromPath('script.js'),
            content: project.jsCode,
            updatedAt: now,
          }
        : null,
    ].filter((f): f is NonNullable<typeof f> => Boolean(f));

    await upsertExternalProject(
      {
        id: `proj_tpl_${project.slug}_${now}`,
        name: project.title,
        description: project.description,
        templateId: project.slug,
        createdAt: now,
        updatedAt: now,
        files,
        folders: [],
        openTabs: files.map((f) => f.path),
        activeFilePath: files[0]?.path || '',
        entryHtmlPath: files.find((f) => f.path === 'index.html')?.path,
        runtimeMode: 'web',
      },
      'playground'
    );
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
        <div className="h-5 w-40 animate-pulse rounded bg-slate-200 dark:bg-[#101D30]" />
        <div className="h-10 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-[#101D30]" />
        <div className="h-[420px] w-full animate-pulse rounded-xl bg-slate-200 dark:bg-[#101D30]" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-[#1E2D45] dark:bg-[#091426]">
          <FolderOpen className="mx-auto h-10 w-10 text-slate-400" />
          <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-[#F1F5F9]">
            Project Not Found
          </h1>
          <p className="mt-2 text-xs text-slate-600 dark:text-[#A8B6C8]">
            {error || 'This project template does not exist or is not published.'}
          </p>
          <button
            type="button"
            onClick={onBackToTemplates}
            className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Project Templates</span>
          </button>
        </div>
      </div>
    );
  }

  const publishedDate = new Date(project.publishedAt || project.createdAt).toLocaleDateString();

  return (
    <article className="mx-auto max-w-6xl space-y-8 px-4 py-8 md:px-6">
      {/* Breadcrumb */}
      <div>
        <button
          type="button"
          onClick={onBackToTemplates}
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Project Templates</span>
        </button>
      </div>

      {/* Header & Metadata */}
      <header className="grid gap-6 rounded-2xl border border-slate-200 bg-white/90 p-6 backdrop-blur-md lg:grid-cols-12 dark:border-[#1E2D45] dark:bg-[#091426]/90">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#A8B6C8]">
            <span className="font-semibold text-cyan-600 dark:text-cyan-400">
              {project.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5" />
              {project.authorName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="h-3.5 w-3.5" />
              {publishedDate}
            </span>
            {project.viewsCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Eye className="h-3.5 w-3.5" />
                  {project.viewsCount} views
                </span>
              </>
            )}
          </div>

          <h1
            className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl dark:text-[#F1F5F9]"
            style={{ textWrap: 'balance' }}
          >
            {project.title}
          </h1>

          <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
            {project.description}
          </p>

          {project.fullDescription.trim() && (
            <div className="border-t border-slate-200 pt-4 text-xs leading-relaxed whitespace-pre-line text-slate-600 dark:border-[#1E2D45] dark:text-[#A8B6C8]">
              {project.fullDescription}
            </div>
          )}

          {(project.technologies.length > 0 || project.tags.length > 0) && (
            <div className="space-y-1.5 border-t border-slate-200 pt-4 text-xs dark:border-[#1E2D45]">
              {project.technologies.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-700 dark:text-[#F1F5F9]">Stack:</span>
                  <span className="font-mono text-cyan-700 dark:text-cyan-300">
                    {project.technologies.join(' · ')}
                  </span>
                </div>
              )}
              {project.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-[#718096]">
                  <span className="font-medium">Tags:</span>
                  <span>{project.tags.join(' · ')}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onOpenLivePreview(project)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Live Preview</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode((prev) => (prev === 'preview' ? 'source' : prev));
                window.setTimeout(() => {
                  sourceSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 40);
              }}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9] dark:hover:bg-[#101D30] whitespace-nowrap"
            >
              <Code2 className="h-3.5 w-3.5 text-cyan-500" />
              <span>View Source Code</span>
            </button>

            {project.demoUrl && /^https?:\/\//i.test(project.demoUrl) && (
              <a
                href={project.demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300 whitespace-nowrap"
              >
                <span>External Live Demo</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Screenshot Showcase */}
        <div className="lg:col-span-5">
          <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-[#1E2D45] dark:bg-[#050B16]">
            {project.thumbnailUrl && !imgFailed ? (
              <img
                src={project.thumbnailUrl}
                alt={`${project.title} screenshot`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#091426] via-[#101D30] to-[#050B16] p-6 text-center">
                <Layers className="h-8 w-8 text-cyan-400" />
                <div className="text-sm font-semibold text-[#F1F5F9]">{project.title}</div>
                <div className="text-xs text-[#A8B6C8]">{project.category}</div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Workspace Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-[#1E2D45]">
        <div
          role="tablist"
          aria-label="Project workspace view"
          className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#1E2D45] dark:bg-[#091426]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'split'}
            onClick={() => setViewMode('split')}
            className={`min-h-[34px] rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
              viewMode === 'split'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                : 'text-slate-600 dark:text-[#A8B6C8]'
            }`}
          >
            Preview &amp; Code
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'preview'}
            onClick={() => setViewMode('preview')}
            className={`min-h-[34px] rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
              viewMode === 'preview'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                : 'text-slate-600 dark:text-[#A8B6C8]'
            }`}
          >
            Interactive Preview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'source'}
            onClick={() => setViewMode('source')}
            className={`min-h-[34px] rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
              viewMode === 'source'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                : 'text-slate-600 dark:text-[#A8B6C8]'
            }`}
          >
            Source Code (HTML / CSS / JS)
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenLivePreview(project)}
          className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400 whitespace-nowrap"
        >
          <Play className="h-3.5 w-3.5" />
          <span>Open Dedicated Preview Page</span>
        </button>
      </div>

      {/* Interactive Live Preview */}
      {viewMode !== 'source' && (
        <section ref={previewSectionRef} className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Interactive Live Preview
          </h2>
          <SandboxedProjectPreview
            title={project.title}
            htmlCode={project.htmlCode}
            cssCode={project.cssCode}
            jsCode={project.jsCode}
            demoUrl={project.demoUrl}
            newTabUrl={`/preview/templates/${encodeURIComponent(project.slug)}`}
            onViewSourceCode={() => {
              setViewMode('source');
              window.setTimeout(() => {
                sourceSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 40);
            }}
          />
        </section>
      )}

      {/* Complete Copyable Source Code */}
      {viewMode !== 'preview' && (
        <section id="source-code" ref={sourceSectionRef} className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Source Code
          </h2>
          <SourceCodeViewer
            title={project.title}
            slug={project.slug}
            description={project.description}
            htmlCode={project.htmlCode}
            cssCode={project.cssCode}
            jsCode={project.jsCode}
            onOpenInIde={() => void handleOpenInIde()}
            onCopyCode={() => {
              void fetch(`/api/templates/${encodeURIComponent(project.slug)}/track`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ metric: 'copy' }),
              }).catch(() => undefined);
            }}
          />
        </section>
      )}
    </article>
  );
};
