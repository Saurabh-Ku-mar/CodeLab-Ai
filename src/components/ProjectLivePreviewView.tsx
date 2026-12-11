import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, FolderOpen, RefreshCw } from 'lucide-react';
import { applyRouteSeo } from '../lib/seoHead';
import type { PublishedProject } from '../types/templates';
import { SandboxedProjectPreview } from './SandboxedProjectPreview';

interface ProjectLivePreviewViewProps {
  slug: string;
  initialProject?: PublishedProject | null;
  onBackToDetails: (project?: PublishedProject) => void;
  onViewSourceCode: (project?: PublishedProject) => void;
  onBackToTemplates: () => void;
}

export const ProjectLivePreviewView: React.FC<ProjectLivePreviewViewProps> = ({
  slug,
  initialProject = null,
  onBackToDetails,
  onViewSourceCode,
  onBackToTemplates,
}) => {
  const cachedMatch =
    initialProject && initialProject.slug === slug ? initialProject : null;

  const [project, setProject] = useState<PublishedProject | null>(cachedMatch);
  const [loading, setLoading] = useState(!cachedMatch);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (cachedMatch) {
      setProject(cachedMatch);
      setLoading(false);
      setError(null);
      applyRouteSeo({
        title: `Live Preview: ${cachedMatch.title} — CodeLab AI`,
        description: cachedMatch.description,
        canonicalPath: `/templates/${cachedMatch.slug}/preview`,
        robots: 'noindex, follow',
        imageUrl: cachedMatch.thumbnailUrl || undefined,
      });
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/templates/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        const data = (await res.json()) as { project?: PublishedProject; error?: string };
        if (!res.ok || !data.project) {
          throw new Error(data.error || 'Published project preview could not be loaded.');
        }
        return data.project;
      })
      .then((proj) => {
        if (!active) return;
        setProject(proj);
        setLoading(false);
        applyRouteSeo({
          title: `Live Preview: ${proj.title} — CodeLab AI`,
          description: proj.description,
          canonicalPath: `/templates/${proj.slug}/preview`,
          robots: 'noindex, follow',
          imageUrl: proj.thumbnailUrl || undefined,
        });
        void fetch(`/api/templates/${encodeURIComponent(proj.slug)}/track`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ metric: 'view' }),
        }).catch(() => undefined);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load project preview.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, cachedMatch, reloadTick]);

  if (loading) {
    return (
      <div className="mx-auto flex h-full max-w-7xl flex-col gap-4 px-4 py-6 md:px-6">
        <div className="h-12 w-full animate-pulse rounded-xl bg-slate-200 dark:bg-[#101D30]" />
        <div className="min-h-[540px] flex-1 animate-pulse rounded-xl bg-slate-200 dark:bg-[#101D30]" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-[#1E2D45] dark:bg-[#091426]">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-[#F1F5F9]">
            Live Preview Unavailable
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
            {error || 'This project template does not exist or is not currently published.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={onBackToTemplates}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              <FolderOpen className="h-4 w-4" />
              <span>Back to Project Templates</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-full max-w-[1600px] flex-col gap-3 px-3 py-4 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#A8B6C8]">
            <button
              type="button"
              onClick={onBackToTemplates}
              className="inline-flex items-center gap-1 hover:text-cyan-600 dark:hover:text-cyan-400"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>Templates</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-cyan-600 dark:text-cyan-400">{project.category}</span>
            {project.technologies.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px]">{project.technologies.join(' · ')}</span>
              </>
            )}
          </div>
          <h1 className="mt-0.5 truncate text-lg font-bold text-slate-900 md:text-xl dark:text-[#F1F5F9]">
            {project.title}
          </h1>
        </div>
      </div>

      <SandboxedProjectPreview
        title={project.title}
        htmlCode={project.htmlCode}
        cssCode={project.cssCode}
        jsCode={project.jsCode}
        demoUrl={project.demoUrl}
        newTabUrl={`/preview/templates/${encodeURIComponent(project.slug)}`}
        onBackToDetails={() => onBackToDetails(project)}
        onViewSourceCode={() => onViewSourceCode(project)}
        minHeightClass="h-[calc(100vh-190px)] min-h-[460px]"
        defaultDevice="responsive"
      />
    </div>
  );
};
