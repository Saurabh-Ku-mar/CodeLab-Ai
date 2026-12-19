import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink, FolderGit2 } from 'lucide-react';
import { ACADEMY_GUIDED_PROJECTS } from '../../data/academy';
import { useAcademyStore } from '../../store/useAcademyStore';
import { useIdeStore } from '../../store/useIdeStore';
import type { AcademyDifficulty } from '../../types/academy';
import type { ProjectFile } from '../../types/ide';

interface AcademyProjectsViewProps {
  onBack: () => void;
}

export const AcademyProjectsView: React.FC<AcademyProjectsViewProps> = ({ onBack }) => {
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const completedProjectIds = useAcademyStore((s) => s.completedProjectIds);
  const projectChecklists = useAcademyStore((s) => s.projectChecklists);
  const toggleProjectStep = useAcademyStore((s) => s.toggleProjectStep);
  const markProjectComplete = useAcademyStore((s) => s.markProjectComplete);

  const createImportedProject = useIdeStore((s) => s.createImportedProject);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);

  const [diffFilter, setDiffFilter] = useState<'ALL' | AcademyDifficulty>('ALL');
  const isHi = teachingLanguage === 'hinglish';
  const pick = (b: { en: string; hinglish: string }) => (isHi ? b.hinglish : b.en);

  const visible =
    diffFilter === 'ALL'
      ? ACADEMY_GUIDED_PROJECTS
      : ACADEMY_GUIDED_PROJECTS.filter((p) => p.difficulty === diffFilter);

  const openInIde = async (projectId: string) => {
    const proj = ACADEMY_GUIDED_PROJECTS.find((p) => p.id === projectId);
    if (!proj) return;
    const now = Date.now();
    const files: ProjectFile[] = proj.starterFiles.map((f, idx) => ({
      id: `gp_${now}_${idx}`,
      name: f.path.split('/').pop() || f.path,
      path: f.path,
      content: f.content,
      language: f.language,
      updatedAt: now,
    }));
    await createImportedProject(proj.title, files, []);
    setActiveSection('playground');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 pb-20 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#A8B6C8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Academy</span>
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Guided Python Projects
            </h1>
            <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
              {completedProjectIds.length} / {ACADEMY_GUIDED_PROJECTS.length} completed · Multi-file workspaces ready to open in Python IDE
            </p>
          </div>
        </div>
        <div className="flex gap-1.5">
          {(['ALL', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setDiffFilter(lvl)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                diffFilter === lvl
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-300'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((proj) => {
          const done = completedProjectIds.includes(proj.id);
          const stepsDone = projectChecklists[proj.id] ?? [];
          return (
            <article
              key={proj.id}
              className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
                      <FolderGit2 className="h-3.5 w-3.5" />
                      <span>{proj.difficulty}</span>
                      <span>·</span>
                      <span>{proj.estimatedMinutes} min</span>
                    </div>
                    <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                      {proj.title}
                    </h2>
                  </div>
                  {done && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Done
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                  {pick(proj.goal)}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {proj.requiredConcepts.map((c) => (
                    <span
                      key={c}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-[#101D30] dark:text-cyan-200"
                    >
                      {c}
                    </span>
                  ))}
                </div>

                <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 dark:bg-[#101D30]">
                  <div className="text-[11px] font-semibold text-slate-700 dark:text-[#F1F5F9]">
                    Build Checklist
                  </div>
                  {proj.steps.map((step, i) => (
                    <label
                      key={i}
                      className="flex cursor-pointer items-start gap-2 text-xs text-slate-600 dark:text-[#A8B6C8]"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(stepsDone[i])}
                        onChange={() => toggleProjectStep(proj.id, i, proj.steps.length)}
                        className="mt-0.5 accent-cyan-500"
                      />
                      <span className={stepsDone[i] ? 'line-through opacity-70' : ''}>
                        {pick(step)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-[#1E2D45]">
                <button
                  type="button"
                  onClick={() => void openInIde(proj.id)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open in Python IDE</span>
                </button>
                <button
                  type="button"
                  onClick={() => markProjectComplete(proj.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                      : 'border-slate-200 text-slate-700 hover:border-emerald-500 dark:border-[#1E2D45] dark:text-[#A8B6C8]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{done ? 'Completed' : 'Mark Done'}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
