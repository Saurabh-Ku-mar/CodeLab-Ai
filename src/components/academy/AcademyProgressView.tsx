import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Cloud,
  Code2,
  Flame,
  FolderKanban,
  Printer,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  ACADEMY_ACHIEVEMENTS,
  ACADEMY_COURSES,
  ACADEMY_GUIDED_PROJECTS,
  ACADEMY_PRACTICE_ITEMS,
  getAllLessonsForCourse,
  getTodayDailyChallenge,
  getTotalAcademyLessonsCount,
} from '../../data/academy';
import { useAcademyStore } from '../../store/useAcademyStore';
import { useAuthStore } from '../../store/useAuthStore';
import type { AcademyLanguageId } from '../../types/academy';
import { FileTypeBadge } from '../FileTypeBadge';
import { EmbeddedLearningEditor } from './EmbeddedLearningEditor';

interface AcademyProgressViewProps {
  onOpenCourse: (languageId: AcademyLanguageId, slug?: string) => void;
}

export const AcademyProgressView: React.FC<AcademyProgressViewProps> = ({ onOpenCourse }) => {
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const completedLessonIds = useAcademyStore((s) => s.completedLessonIds);
  const completedExerciseIds = useAcademyStore((s) => s.completedExerciseIds);
  const solvedPracticeIds = useAcademyStore((s) => s.solvedPracticeIds);
  const completedProjectIds = useAcademyStore((s) => s.completedProjectIds);
  const solvedDailyIds = useAcademyStore((s) => s.solvedDailyIds);
  const quizScores = useAcademyStore((s) => s.quizScores);
  const streakDays = useAcademyStore((s) => s.streakDays);
  const totalLearningSeconds = useAcademyStore((s) => s.totalLearningSeconds);
  const unlockedAchievementIds = useAcademyStore((s) => s.unlockedAchievementIds);
  const syncState = useAcademyStore((s) => s.syncState);
  const syncError = useAcademyStore((s) => s.syncError);
  const syncWithCloud = useAcademyStore((s) => s.syncWithCloud);
  const markDailyChallengeSolved = useAcademyStore((s) => s.markDailyChallengeSolved);
  const resetProgress = useAcademyStore((s) => s.resetProgress);

  const authUser = useAuthStore((s) => s.user);
  const authProfile = useAuthStore((s) => s.profile);

  const [showSummaryPrintCard, setShowSummaryPrintCard] = useState(false);

  const totalLessons = getTotalAcademyLessonsCount();
  const dailyChallenge = getTodayDailyChallenge();
  const isDailySolved = solvedDailyIds.includes(dailyChallenge.id);

  const quizValues = Object.values(quizScores);
  const avgQuizPct =
    quizValues.length > 0
      ? Math.round(
          (quizValues.reduce((acc, q) => acc + q.score / Math.max(1, q.total), 0) /
            quizValues.length) *
            100
        )
      : 0;

  const studyMinutes = Math.max(0, Math.round(totalLearningSeconds / 60));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-6 md:py-8">
      {/* Header + Sync & Printable Completion Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
              My Learning Progress & Milestones
            </h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
              {authUser
                ? `Signed in as ${authProfile?.full_name || authUser.email} · Sync status: ${syncState}`
                : 'Guest mode: Progress is saved automatically in your browser localStorage.'}
            </p>
            {syncError && (
              <p className="mt-1 text-xs text-amber-500">Sync note: {syncError}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {authUser && (
              <button
                type="button"
                onClick={() => void syncWithCloud()}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-700 dark:text-cyan-300"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Sync Now</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSummaryPrintCard((s) => !s)}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]"
            >
              <Printer className="h-3.5 w-3.5 text-cyan-500" />
              <span>Completion Summary</span>
            </button>
            <button
              type="button"
              onClick={resetProgress}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-500 hover:text-rose-500 dark:border-[#1E2D45]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Local Progress</span>
            </button>
          </div>
        </div>
      </section>

      {/* Printable Non-Accredited Completion Summary */}
      {showSummaryPrintCard && (
        <section className="rounded-2xl border border-cyan-500/40 bg-white p-6 dark:bg-[#091426]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                CodeLab Academy Completion Summary (Non-Accredited Self-Paced Record)
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-[#F1F5F9]">
                Learner: {authProfile?.full_name || authProfile?.username || 'CodeLab Learner'}
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
                Issued {new Date().toLocaleDateString()} · Lessons completed:{' '}
                {completedLessonIds.length}/{totalLessons} · Practice exercises solved:{' '}
                {solvedPracticeIds.length + completedExerciseIds.length} · Projects completed:{' '}
                {completedProjectIds.length}
              </p>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-[#718096]">
                Note: This printable summary documents self-paced practice completed inside CodeLab Academy and does not constitute formal academic accreditation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 print:hidden"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Summary</span>
            </button>
          </div>
        </section>
      )}

      {/* Key Metrics */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500 dark:text-[#A8B6C8]">Lessons Completed</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {completedLessonIds.length}/{totalLessons}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500 dark:text-[#A8B6C8]">Quiz Average</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-600 dark:text-cyan-400">
            {avgQuizPct}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500 dark:text-[#A8B6C8]">Exercises Solved</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-500">
            {solvedPracticeIds.length + completedExerciseIds.length}/
            {ACADEMY_PRACTICE_ITEMS.length + totalLessons}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500 dark:text-[#A8B6C8]">Projects Done</div>
          <div className="mt-1 flex items-center gap-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            <FolderKanban className="h-5 w-5 text-cyan-500" />
            <span>
              {completedProjectIds.length}/{ACADEMY_GUIDED_PROJECTS.length}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500 dark:text-[#A8B6C8]">Streak & Study Time</div>
          <div className="mt-1 flex items-center gap-3 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            <span className="inline-flex items-center gap-1">
              <Flame className="h-4 w-4 text-amber-400" />
              {streakDays}d
            </span>
            <span className="inline-flex items-center gap-1 text-sm text-slate-500 dark:text-[#A8B6C8]">
              <Clock className="h-3.5 w-3.5" />
              {studyMinutes}m
            </span>
          </div>
        </div>
      </section>

      {/* Daily Challenge Interactive Box */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Code2 className="h-4 w-4" />
              <span>Daily Coding Challenge · +{dailyChallenge.xpReward} XP</span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-[#F1F5F9]">
              {dailyChallenge.title}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
              {dailyChallenge.prompt[teachingLanguage]}
            </p>
          </div>
          {isDailySolved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-500">
              <CheckCircle2 className="h-4 w-4" /> Solved Today
            </span>
          )}
        </div>

        <EmbeddedLearningEditor
          languageId={dailyChallenge.languageId}
          fileName={dailyChallenge.entryFileName}
          initialCode={dailyChallenge.starterCode}
          testCases={dailyChallenge.testCases}
          title={dailyChallenge.title}
          onTestsPassed={() => markDailyChallengeSolved(dailyChallenge.id)}
        />
      </section>

      {/* Per-Language Progress + Achievements Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
            Progress Across All 9 Languages
          </h2>
          <div className="space-y-3">
            {ACADEMY_COURSES.map((course) => {
              const lessons = getAllLessonsForCourse(course.id);
              const done = lessons.filter((l) => completedLessonIds.includes(l.id)).length;
              const pct = lessons.length > 0 ? Math.round((done / lessons.length) * 100) : 0;
              return (
                <div
                  key={course.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#1E2D45] dark:bg-[#101D30]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-[#F1F5F9]">
                        <FileTypeBadge language={course.id} />
                        {course.title}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-[#A8B6C8]">
                        {done}/{lessons.length} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-[#050B16]">
                      <div className="h-full bg-cyan-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenCourse(course.id)}
                    className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-cyan-600 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-cyan-400"
                  >
                    Open
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
              <Award className="h-4 w-4 text-amber-400" />
              <span>Achievement Badges</span>
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {unlockedAchievementIds.length}/{ACADEMY_ACHIEVEMENTS.length}
            </span>
          </div>
          <div className="space-y-2.5">
            {ACADEMY_ACHIEVEMENTS.map((badge) => {
              const unlocked = unlockedAchievementIds.includes(badge.id);
              return (
                <div
                  key={badge.id}
                  className={`flex items-start gap-3 rounded-xl border p-3 ${
                    unlocked
                      ? 'border-cyan-500/40 bg-cyan-500/10'
                      : 'border-slate-200 bg-slate-50 opacity-70 dark:border-[#1E2D45] dark:bg-[#101D30]'
                  }`}
                >
                  <Sparkles
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      unlocked ? 'text-cyan-500' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-[#F1F5F9]">
                      {badge.title} {unlocked ? '· Unlocked' : ''}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-[#A8B6C8]">
                      {badge.description[teachingLanguage]}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-500 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#A8B6C8]">
            <Cloud className="h-4 w-4 shrink-0 text-cyan-500" />
            <span>
              Sign in via Account to merge guest browser progress safely with your cloud profile.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
