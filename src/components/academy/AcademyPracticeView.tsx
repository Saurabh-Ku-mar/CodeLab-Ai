import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  Sparkles,
  Target,
} from 'lucide-react';
import { ACADEMY_COURSES, ACADEMY_PRACTICE_ITEMS } from '../../data/academy';
import { useAcademyStore } from '../../store/useAcademyStore';
import type {
  AcademyDifficulty,
  AcademyExerciseType,
  AcademyLanguageId,
} from '../../types/academy';
import { FileTypeBadge } from '../FileTypeBadge';
import { AcademyTutorDrawer } from './AcademyTutorDrawer';
import { EmbeddedLearningEditor } from './EmbeddedLearningEditor';

const TYPE_LABELS: Record<AcademyExerciseType, string> = {
  mcq: 'Multiple Choice',
  'predict-output': 'Predict Output',
  'find-error': 'Find the Error',
  debug: 'Fix Broken Code',
  'write-code': 'Write the Code',
};

export const AcademyPracticeView: React.FC = () => {
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const solvedPracticeIds = useAcademyStore((s) => s.solvedPracticeIds);
  const practiceAttempts = useAcademyStore((s) => s.practiceAttempts);
  const recordPracticeAttempt = useAcademyStore((s) => s.recordPracticeAttempt);
  const openTutorDrawer = useAcademyStore((s) => s.openTutorDrawer);

  const [langFilter, setLangFilter] = useState<'all' | AcademyLanguageId>('all');
  const [diffFilter, setDiffFilter] = useState<'All' | AcademyDifficulty>('All');
  const [typeFilter, setTypeFilter] = useState<'all' | AcademyExerciseType>('all');
  const [selectedId, setSelectedId] = useState<string>(ACADEMY_PRACTICE_ITEMS[0].id);

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [mcqChecked, setMcqChecked] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const [solutionShown, setSolutionShown] = useState(false);
  const [codeDraft, setCodeDraft] = useState('');

  const filteredItems = useMemo(() => {
    return ACADEMY_PRACTICE_ITEMS.filter((item) => {
      if (langFilter !== 'all' && item.languageId !== langFilter) return false;
      if (diffFilter !== 'All' && item.difficulty !== diffFilter) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      return true;
    });
  }, [langFilter, diffFilter, typeFilter]);

  const activeItem =
    filteredItems.find((i) => i.id === selectedId) ?? filteredItems[0] ?? null;

  const selectProblem = (id: string) => {
    setSelectedId(id);
    setSelectedOption(null);
    setMcqChecked(false);
    setHintsShown(0);
    setSolutionShown(false);
    const next = ACADEMY_PRACTICE_ITEMS.find((p) => p.id === id);
    setCodeDraft(next?.starterCode || next?.codeSnippet || '');
  };

  const handleCheckMcq = () => {
    if (!activeItem || selectedOption === null) return;
    setMcqChecked(true);
    const isCorrect = selectedOption === activeItem.correctOptionIndex;
    recordPracticeAttempt(activeItem.id, isCorrect);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-6 md:py-8">
      {/* Header & Filters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400">
              <Target className="h-4 w-4" />
              <span>Practice & Assessment Arena</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
              Solve, Debug & Predict Code
            </h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
              Solutions stay hidden until you ask. Solved:{' '}
              <strong className="font-mono tabular-nums text-emerald-500">
                {solvedPracticeIds.length}/{ACADEMY_PRACTICE_ITEMS.length}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value as 'all' | AcademyLanguageId)}
              aria-label="Filter practice by language"
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9]"
            >
              <option value="all">All 9 Languages</option>
              {ACADEMY_COURSES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>

            <select
              value={diffFilter}
              onChange={(e) => setDiffFilter(e.target.value as 'All' | AcademyDifficulty)}
              aria-label="Filter practice by difficulty"
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9]"
            >
              <option value="All">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | AcademyExerciseType)}
              aria-label="Filter practice by question type"
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9]"
            >
              <option value="all">All Exercise Types</option>
              {Object.entries(TYPE_LABELS).map(([val, lbl]) => (
                <option key={val} value={val}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Problem List */}
        <aside className="space-y-2 lg:col-span-4">
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#A8B6C8]">
              No practice exercises match these filters.
            </div>
          ) : (
            filteredItems.map((item) => {
              const isSolved = solvedPracticeIds.includes(item.id);
              const isActive = activeItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectProblem(item.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    isActive
                      ? 'border-cyan-500 bg-cyan-500/10'
                      : 'border-slate-200 bg-white hover:border-cyan-500/50 dark:border-[#1E2D45] dark:bg-[#091426]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileTypeBadge language={item.languageId} />
                      <span className="text-xs font-bold text-slate-900 dark:text-[#F1F5F9]">
                        {item.title}
                      </span>
                    </div>
                    {isSolved && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-[#718096]">
                    {TYPE_LABELS[item.type]} · {item.difficulty} · {item.topic}
                  </p>
                </button>
              );
            })
          )}
        </aside>

        {/* Active Practice Workspace */}
        <section className="lg:col-span-8">
          {activeItem && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#A8B6C8]">
                    <FileTypeBadge language={activeItem.languageId} />
                    <span>{TYPE_LABELS[activeItem.type]}</span>
                    <span>·</span>
                    <span>{activeItem.difficulty}</span>
                    <span>·</span>
                    <span className="tabular-nums">
                      Attempts: {practiceAttempts[activeItem.id] || 0}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-[#F1F5F9]">
                    {activeItem.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    openTutorDrawer(
                      `Give me a small hint for practice problem "${activeItem.title}" without spoiling the answer.`
                    )
                  }
                  className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-700 dark:text-cyan-300"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Ask AI Hint</span>
                </button>
              </div>

              <p className="text-sm leading-relaxed text-slate-700 dark:text-[#F1F5F9]">
                {activeItem.prompt[teachingLanguage]}
              </p>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#A8B6C8]">
                <strong className="text-slate-900 dark:text-[#F1F5F9]">Approach tip: </strong>
                {activeItem.exampleWalkthrough[teachingLanguage]}
              </div>

              {/* Code Snippet / Editor OR MCQ Options */}
              {activeItem.options ? (
                <div className="space-y-3">
                  {activeItem.codeSnippet && (
                    <pre className="overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs text-cyan-200 dark:border-[#1E2D45]">
                      {activeItem.codeSnippet}
                    </pre>
                  )}

                  <div className="space-y-2">
                    {activeItem.options.map((opt, idx) => {
                      const picked = selectedOption === idx;
                      const correct = idx === activeItem.correctOptionIndex;
                      let cls =
                        'border-slate-200 bg-slate-50 text-slate-800 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#F1F5F9]';
                      if (mcqChecked) {
                        if (correct) cls = 'border-emerald-500 bg-emerald-500/15 font-semibold text-emerald-700 dark:text-emerald-300';
                        else if (picked) cls = 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300';
                      } else if (picked) {
                        cls = 'border-cyan-500 bg-cyan-500/15 font-semibold text-cyan-800 dark:text-cyan-200';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedOption(idx)}
                          className={`min-h-[42px] w-full rounded-lg border px-4 py-2 text-left text-xs ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={selectedOption === null}
                    onClick={handleCheckMcq}
                    className="flex min-h-[40px] items-center gap-2 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                  >
                    <span>Submit Answer</span>
                  </button>

                  {mcqChecked && (
                    <div
                      className={`rounded-lg border p-3 text-xs ${
                        selectedOption === activeItem.correctOptionIndex
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                      }`}
                    >
                      {selectedOption === activeItem.correctOptionIndex
                        ? 'Correct! Nice work.'
                        : 'Not quite — check the hint or try another choice.'}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <EmbeddedLearningEditor
                    languageId={activeItem.languageId}
                    fileName={activeItem.entryFileName || `practice.${activeItem.languageId}`}
                    initialCode={activeItem.starterCode || ''}
                    testCases={activeItem.testCases}
                    title={activeItem.title}
                    onCodeChange={(next) => setCodeDraft(next)}
                    onTestsPassed={() => recordPracticeAttempt(activeItem.id, true)}
                    onAskTutorWithError={(code, err) =>
                      openTutorDrawer(`Explain why this failed in ${activeItem.title}: ${err}\n${code}`)
                    }
                  />
                  <button
                    type="button"
                    onClick={() => recordPracticeAttempt(activeItem.id, true)}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Mark Practice Completed</span>
                  </button>
                </div>
              )}

              {/* Progressive Hints & Opt-In Solution */}
              <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4 dark:border-[#1E2D45]">
                {hintsShown < activeItem.hints.length && (
                  <button
                    type="button"
                    onClick={() => setHintsShown((h) => h + 1)}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                    <span>
                      Hint ({hintsShown}/{activeItem.hints.length})
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSolutionShown((s) => !s)}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]"
                >
                  {solutionShown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{solutionShown ? 'Hide Solution' : 'Reveal Solution'}</span>
                </button>
              </div>

              {hintsShown > 0 && (
                <div className="space-y-2">
                  {activeItem.hints.slice(0, hintsShown).map((h, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200"
                    >
                      <strong>Hint {i + 1}: </strong>
                      {h[teachingLanguage]}
                    </div>
                  ))}
                </div>
              )}

              {solutionShown && (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#101D30]">
                  <div className="text-xs font-bold text-slate-900 dark:text-[#F1F5F9]">
                    Solution & Why It Works
                  </div>
                  {activeItem.solutionCode && (
                    <pre className="overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
                      {activeItem.solutionCode}
                    </pre>
                  )}
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                    {activeItem.solutionExplanation[teachingLanguage]}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {activeItem && (
        <AcademyTutorDrawer
          languageId={activeItem.languageId}
          lessonTitle={activeItem.title}
          activeCode={codeDraft || activeItem.starterCode || activeItem.codeSnippet}
        />
      )}
    </div>
  );
};
