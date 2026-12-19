import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Flame, Lightbulb, Sparkles } from 'lucide-react';
import { ACADEMY_PRACTICE_ITEMS, getTodayDailyChallenge } from '../../data/academy';
import { useAcademyStore } from '../../store/useAcademyStore';
import type { AcademyDifficulty, AcademyExerciseType } from '../../types/academy';
import { AcademyTutorDrawer } from './AcademyTutorDrawer';
import { EmbeddedLearningEditor } from './EmbeddedLearningEditor';

interface AcademyPracticeViewProps {
  onBack: () => void;
}

const TYPE_LABELS: Record<'ALL' | AcademyExerciseType, string> = {
  ALL: 'All Types',
  mcq: 'MCQ',
  'predict-output': 'Predict Output',
  'find-error': 'Find Error',
  debug: 'Debug Code',
  'write-code': 'Write Python',
};

export const AcademyPracticeView: React.FC<AcademyPracticeViewProps> = ({ onBack }) => {
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const solvedPracticeIds = useAcademyStore((s) => s.solvedPracticeIds);
  const solvedDailyIds = useAcademyStore((s) => s.solvedDailyIds);
  const recordPracticeAttempt = useAcademyStore((s) => s.recordPracticeAttempt);
  const markDailyChallengeSolved = useAcademyStore((s) => s.markDailyChallengeSolved);
  const recordSubmission = useAcademyStore((s) => s.recordSubmission);
  const openTutorDrawer = useAcademyStore((s) => s.openTutorDrawer);

  const [typeFilter, setTypeFilter] = useState<'ALL' | AcademyExerciseType>('ALL');
  const [diffFilter, setDiffFilter] = useState<'ALL' | AcademyDifficulty>('ALL');
  const [selectedMcq, setSelectedMcq] = useState<Record<string, number>>({});
  const [checkedMcq, setCheckedMcq] = useState<Record<string, boolean>>({});
  const [showHintIds, setShowHintIds] = useState<Record<string, boolean>>({});

  const daily = useMemo(() => getTodayDailyChallenge(), []);
  const isHi = teachingLanguage === 'hinglish';
  const pick = (b: { en: string; hinglish: string }) => (isHi ? b.hinglish : b.en);
  const dailySolved = solvedDailyIds.includes(daily.id);

  const filtered = ACADEMY_PRACTICE_ITEMS.filter((item) => {
    if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
    if (diffFilter !== 'ALL' && item.difficulty !== diffFilter) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 pb-20 sm:p-6">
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
              Python Practice Lab
            </h1>
            <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
              {solvedPracticeIds.length} / {ACADEMY_PRACTICE_ITEMS.length} challenges solved
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openTutorDrawer()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-700 dark:text-cyan-300"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>AI Tutor</span>
        </button>
      </div>

      {/* Daily Challenge Card */}
      <section className="space-y-3 rounded-2xl border border-cyan-500/35 bg-gradient-to-br from-[#091426] to-[#050B16] p-5 text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-semibold text-cyan-300">
              Daily Python Challenge · +{daily.xpReward} XP
            </span>
          </div>
          {dailySolved && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Completed Today
            </span>
          )}
        </div>
        <h2 className="text-lg font-bold text-white">{daily.title}</h2>
        <p className="text-xs leading-relaxed text-slate-300">{pick(daily.prompt)}</p>
        <EmbeddedLearningEditor
          languageId="python"
          fileName={daily.entryFileName}
          initialCode={daily.starterCode}
          testCases={daily.testCases}
          title="Daily Challenge Runner"
          heightClass="h-40"
          onTestsPassed={() => {
            markDailyChallengeSolved(daily.id);
            recordSubmission({
              targetId: daily.id,
              kind: 'daily',
              passed: true,
              code: daily.starterCode,
              outputPreview: daily.testCases[0]?.description ?? 'passed',
            });
          }}
        />
      </section>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(TYPE_LABELS) as Array<'ALL' | AcademyExerciseType>).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                typeFilter === t
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-300'
              }`}
            >
              {TYPE_LABELS[t]}
            </button>
          ))}
        </div>
        <select
          aria-label="Filter by difficulty"
          value={diffFilter}
          onChange={(e) => setDiffFilter(e.target.value as 'ALL' | AcademyDifficulty)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-200"
        >
          <option value="ALL">All Levels</option>
          <option value="Beginner">Beginner</option>
          <option value="Intermediate">Intermediate</option>
          <option value="Advanced">Advanced</option>
        </select>
      </div>

      {/* Practice Items */}
      <div className="space-y-4">
        {filtered.map((item) => {
          const solved = solvedPracticeIds.includes(item.id);
          const isMcq = Boolean(item.options && item.options.length > 0);
          const picked = selectedMcq[item.id];
          const checked = checkedMcq[item.id];
          return (
            <article
              key={item.id}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
                    {TYPE_LABELS[item.type]} · {item.difficulty} · {item.topic}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                </div>
                {solved && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Solved
                  </span>
                )}
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                {pick(item.prompt)}
              </p>

              {item.codeSnippet && (
                <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200">
                  {item.codeSnippet}
                </pre>
              )}

              {isMcq && item.options ? (
                <div className="space-y-2.5">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {item.options.map((opt, idx) => {
                      const isSel = picked === idx;
                      const isCorrect = checked && idx === item.correctOptionIndex;
                      const isWrong = checked && isSel && idx !== item.correctOptionIndex;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (checked) return;
                            setSelectedMcq((prev) => ({ ...prev, [item.id]: idx }));
                          }}
                          className={`rounded-xl border px-3 py-2 text-left text-xs ${
                            isCorrect
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                              : isWrong
                                ? 'border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-200'
                                : isSel
                                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-900 dark:text-cyan-200'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-cyan-500/50 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-slate-200'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={picked === undefined || checked}
                      onClick={() => {
                        setCheckedMcq((prev) => ({ ...prev, [item.id]: true }));
                        recordPracticeAttempt(item.id, picked === item.correctOptionIndex);
                      }}
                      className="rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                    >
                      Check Answer
                    </button>
                    {checked && (
                      <span className="text-xs text-slate-600 dark:text-[#A8B6C8]">
                        {pick(item.solutionExplanation)}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <EmbeddedLearningEditor
                  languageId="python"
                  fileName={item.entryFileName || 'practice.py'}
                  initialCode={item.starterCode || ''}
                  testCases={item.testCases}
                  heightClass="h-44"
                  onTestsPassed={() => recordPracticeAttempt(item.id, true)}
                />
              )}

              <button
                type="button"
                onClick={() =>
                  setShowHintIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                }
                className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 hover:underline dark:text-amber-300"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>{showHintIds[item.id] ? 'Hide Hint' : 'Show Hint'}</span>
              </button>
              {showHintIds[item.id] && item.hints[0] && (
                <p className="rounded-lg bg-amber-500/10 p-2.5 text-xs text-amber-900 dark:text-amber-200">
                  {pick(item.hints[0])}
                </p>
              )}
            </article>
          );
        })}
      </div>

      <AcademyTutorDrawer languageId="python" lessonTitle="Python Practice Lab" />
    </div>
  );
};
