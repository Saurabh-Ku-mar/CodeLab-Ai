import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderKanban,
  Lightbulb,
  ListChecks,
} from 'lucide-react';
import { ACADEMY_COURSES, ACADEMY_GUIDED_PROJECTS } from '../../data/academy';
import { useAcademyStore } from '../../store/useAcademyStore';
import { useIdeStore } from '../../store/useIdeStore';
import type { AcademyLanguageId } from '../../types/academy';
import type { ProjectFile } from '../../types/ide';
import { FileTypeBadge } from '../FileTypeBadge';
import { EmbeddedLearningEditor } from './EmbeddedLearningEditor';

export const AcademyProjectsView: React.FC = () => {
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const completedProjectIds = useAcademyStore((s) => s.completedProjectIds);
  const projectChecklists = useAcademyStore((s) => s.projectChecklists);
  const toggleProjectStep = useAcademyStore((s) => s.toggleProjectStep);
  const markProjectComplete = useAcademyStore((s) => s.markProjectComplete);

  const createImportedProject = useIdeStore((s) => s.createImportedProject);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);

  const [langFilter, setLangFilter] = useState<'all' | AcademyLanguageId>('all');
  const [selectedId, setSelectedId] = useState<string>(ACADEMY_GUIDED_PROJECTS[0].id);
  const [showHint, setShowHint] = useState(false);

  const filtered = useMemo(() => {
    return ACADEMY_GUIDED_PROJECTS.filter((p) =>
      langFilter === 'all' ? true : p.languageId === langFilter
    );
  }, [langFilter]);

  const activeProject = filtered.find((p) => p.id === selectedId) ?? filtered[0] ?? null;

  const handleOpenStarterInIde = async () => {
    if (!activeProject) return;
    const now = Date.now();
    const files: ProjectFile[] = activeProject.starterFiles.map((f, idx) => ({
      id: `ac_proj_${now}_${idx}`,
      name: f.path.split('/').pop() || f.path,
      path: f.path,
      content: f.content,
      language: f.language,
      updatedAt: now,
    }));
    await createImportedProject(activeProject.title, files, []);
    setActiveSection('playground');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-6 md:py-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400">
              <FolderKanban className="h-4 w-4" />
              <span>Guided Real-World Project Tracks ({ACADEMY_GUIDED_PROJECTS.length} Projects)</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
              Build Portfolio-Ready Mini Applications
            </h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
              Step-by-step blueprints across all 9 languages. Completed:{' '}
              <strong className="font-mono tabular-nums text-emerald-500">
                {completedProjectIds.length}/{ACADEMY_GUIDED_PROJECTS.length}
              </strong>
            </p>
          </div>

          <select
            value={langFilter}
            onChange={(e) => {
              setLangFilter(e.target.value as 'all' | AcademyLanguageId);
              setShowHint(false);
            }}
            aria-label="Filter projects by language"
            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9]"
          >
            <option value="all">All 9 Languages ({ACADEMY_GUIDED_PROJECTS.length})</option>
            {ACADEMY_COURSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="max-h-[75vh] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
          {filtered.map((proj) => {
            const done = completedProjectIds.includes(proj.id);
            const isActive = activeProject?.id === proj.id;
            return (
              <button
                key={proj.id}
                type="button"
                onClick={() => {
                  setSelectedId(proj.id);
                  setShowHint(false);
                }}
                className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                  isActive
                    ? 'border-cyan-500 bg-cyan-500/10'
                    : 'border-slate-200 bg-white hover:border-cyan-500/50 dark:border-[#1E2D45] dark:bg-[#091426]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileTypeBadge language={proj.languageId} />
                    <span className="text-xs font-bold text-slate-900 dark:text-[#F1F5F9]">
                      {proj.title}
                    </span>
                  </div>
                  {done && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-[#718096]">
                  {proj.difficulty} · ~{proj.estimatedMinutes}m · {proj.starterFiles.length} file(s)
                </p>
              </button>
            );
          })}
        </aside>

        <section className="lg:col-span-8">
          {activeProject && (
            <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#A8B6C8]">
                    <FileTypeBadge language={activeProject.languageId} />
                    <span>{activeProject.difficulty}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-cyan-500" />
                      {activeProject.estimatedMinutes} mins
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-[#F1F5F9]">
                    {activeProject.title}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleOpenStarterInIde()}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Starter in IDE</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => markProjectComplete(activeProject.id)}
                    className={`flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                      completedProjectIds.includes(activeProject.id)
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {completedProjectIds.includes(activeProject.id)
                        ? 'Project Completed'
                        : 'Mark Complete'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#101D30]">
                <div className="text-xs font-bold text-cyan-600 dark:text-cyan-400">
                  Project Goal
                </div>
                <p className="mt-1 text-sm text-slate-700 dark:text-[#F1F5F9]">
                  {activeProject.goal[teachingLanguage]}
                </p>
                <p className="mt-2 text-xs text-slate-500 dark:text-[#A8B6C8]">
                  <strong>Required Concepts:</strong> {activeProject.requiredConcepts.join(' · ')}
                </p>
              </div>

              {/* Interactive Step-by-Step Checklist */}
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-[#F1F5F9]">
                  <ListChecks className="h-4 w-4 text-cyan-500" />
                  <span>Step-by-Step Build Checklist</span>
                </h3>
                <div className="mt-2.5 space-y-2">
                  {activeProject.steps.map((step, idx) => {
                    const checked = Boolean(projectChecklists[activeProject.id]?.[idx]);
                    return (
                      <label
                        key={idx}
                        className="flex min-h-[40px] cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#1E2D45] dark:bg-[#101D30]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleProjectStep(activeProject.id, idx, activeProject.steps.length)
                          }
                          className="mt-0.5 h-4 w-4 accent-cyan-500"
                        />
                        <span
                          className={
                            checked
                              ? 'text-slate-400 line-through dark:text-slate-500'
                              : 'text-slate-700 dark:text-[#F1F5F9]'
                          }
                        >
                          Step {idx + 1}: {step[teachingLanguage]}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Live Starter File Sandbox */}
              {activeProject.starterFiles[0] && (
                <div>
                  <h3 className="mb-2 text-sm font-bold text-slate-900 dark:text-[#F1F5F9]">
                    Starter Code Preview & Testbench ({activeProject.starterFiles[0].path})
                  </h3>
                  <EmbeddedLearningEditor
                    languageId={activeProject.languageId}
                    fileName={activeProject.starterFiles[0].path}
                    initialCode={activeProject.starterFiles[0].content}
                    title={activeProject.title}
                  />
                </div>
              )}

              {/* Expected Behavior & Verification Checklist */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#101D30]">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-[#F1F5F9]">
                    Expected Behavior
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                    {activeProject.expectedBehavior[teachingLanguage]}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#101D30]">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-[#F1F5F9]">
                    Self-Test Checklist
                  </h3>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
                    {activeProject.testChecklist.map((chk, idx) => (
                      <li key={idx}>· {chk}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {activeProject.hints.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                    <span>{showHint ? 'Hide Next-Step Idea' : 'Show Next-Step Extension Idea'}</span>
                  </button>
                  {showHint && (
                    <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                      {activeProject.hints[0][teachingLanguage]}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
