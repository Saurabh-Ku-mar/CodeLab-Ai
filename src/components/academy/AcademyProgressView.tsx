import React, { useMemo } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Code2,
  Flame,
  RefreshCw,
  Rocket,
  Sparkles,
} from 'lucide-react';
import {
  ACADEMY_ACHIEVEMENTS,
  PYTHON_COURSE,
  getAllPythonChapters,
} from '../../data/academy';
import { useAcademyStore } from '../../store/useAcademyStore';

interface AcademyProgressViewProps {
  onBack: () => void;
}

export const AcademyProgressView: React.FC<AcademyProgressViewProps> = ({ onBack }) => {
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const completedLessonIds = useAcademyStore((s) => s.completedLessonIds);
  const completedExerciseIds = useAcademyStore((s) => s.completedExerciseIds);
  const solvedPracticeIds = useAcademyStore((s) => s.solvedPracticeIds);
  const completedProjectIds = useAcademyStore((s) => s.completedProjectIds);
  const streakDays = useAcademyStore((s) => s.streakDays);
  const totalLearningSeconds = useAcademyStore((s) => s.totalLearningSeconds);
  const unlockedAchievementIds = useAcademyStore((s) => s.unlockedAchievementIds);
  const weeklyActivity = useAcademyStore((s) => s.weeklyActivity);
  const dailyLessonsGoal = useAcademyStore((s) => s.dailyLessonsGoal);
  const dailyTargetMinutes = useAcademyStore((s) => s.dailyTargetMinutes);
  const syncState = useAcademyStore((s) => s.syncState);
  const syncWithCloud = useAcademyStore((s) => s.syncWithCloud);
  const resetProgress = useAcademyStore((s) => s.resetProgress);

  const allChapters = useMemo(() => getAllPythonChapters(), []);
  const isHi = teachingLanguage === 'hinglish';

  const last7Days = useMemo(() => {
    const days: Array<{ iso: string; label: string; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000);
      const iso = d.toISOString().slice(0, 10);
      days.push({
        iso,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        count: weeklyActivity[iso] ?? 0,
      });
    }
    return days;
  }, [weeklyActivity]);

  const maxCount = Math.max(1, ...last7Days.map((d) => d.count));
  const minutesSpent = Math.round(totalLearningSeconds / 60);

  const renderIcon = (name: string) => {
    switch (name) {
      case 'flame':
        return <Flame className="h-4 w-4 text-amber-400" />;
      case 'award':
        return <Award className="h-4 w-4 text-cyan-400" />;
      case 'check':
        return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
      case 'rocket':
        return <Rocket className="h-4 w-4 text-teal-400" />;
      case 'code':
        return <Code2 className="h-4 w-4 text-sky-400" />;
      default:
        return <Sparkles className="h-4 w-4 text-cyan-400" />;
    }
  };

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
              Learning Progress & Weekly Report
            </h1>
            <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
              Sync status: <span className="font-semibold capitalize">{syncState}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void syncWithCloud()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-700 dark:text-cyan-300"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Sync Progress</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500 dark:text-[#A8B6C8]">Chapters Completed</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {completedLessonIds.length}/{allChapters.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500 dark:text-[#A8B6C8]">Exercises & Practice</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {completedExerciseIds.length + solvedPracticeIds.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs text-slate-500 dark:text-[#A8B6C8]">Projects Built</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {completedProjectIds.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-[#A8B6C8]">
            <Clock className="h-3.5 w-3.5" /> Study Time / Streak
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {minutesSpent}m · {streakDays}d
          </div>
        </div>
      </div>

      {/* Weekly Activity Chart */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Last 7 Days Activity
          </h2>
          <span className="text-xs text-slate-500 dark:text-[#A8B6C8]">
            Daily goal: {dailyLessonsGoal} action(s) · {dailyTargetMinutes} min/day
          </span>
        </div>
        <div className="grid h-36 grid-cols-7 items-end gap-2">
          {last7Days.map((d) => {
            const pct = Math.max(8, Math.round((d.count / maxCount) * 100));
            return (
              <div key={d.iso} className="flex flex-col items-center gap-1.5">
                <span className="text-[11px] font-semibold tabular-nums text-cyan-600 dark:text-cyan-300">
                  {d.count}
                </span>
                <div className="flex h-24 w-full items-end rounded-lg bg-slate-100 p-1 dark:bg-[#050B16]">
                  <div
                    className={`w-full rounded-md transition-all ${
                      d.count >= dailyLessonsGoal ? 'bg-emerald-500' : d.count > 0 ? 'bg-cyan-500' : 'bg-slate-300 dark:bg-slate-800'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-500 dark:text-[#A8B6C8]">{d.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Stage Breakdown */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Python 5-Stage Mastery
        </h2>
        <div className="space-y-3">
          {PYTHON_COURSE.modules.map((mod) => {
            const done = mod.lessons.filter((l) => completedLessonIds.includes(l.id)).length;
            const pct = mod.lessons.length ? Math.round((done / mod.lessons.length) * 100) : 0;
            return (
              <div key={mod.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{mod.title}</span>
                  <span className="tabular-nums text-slate-500 dark:text-[#A8B6C8]">
                    {done}/{mod.lessons.length} ({pct}%)
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-[#050B16]">
                  <div className="h-full bg-cyan-500 transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Achievements */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Achievements</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACADEMY_ACHIEVEMENTS.map((a) => {
            const unlocked = unlockedAchievementIds.includes(a.id);
            return (
              <div
                key={a.id}
                className={`rounded-xl border p-3.5 ${
                  unlocked
                    ? 'border-cyan-500/40 bg-cyan-500/10'
                    : 'border-slate-200 bg-slate-50 opacity-60 dark:border-[#1E2D45] dark:bg-[#101D30]'
                }`}
              >
                <div className="flex items-center gap-2">
                  {renderIcon(a.iconName)}
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{a.title}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-[#A8B6C8]">
                  {isHi ? a.description.hinglish : a.description.en}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => resetProgress()}
          className="rounded-xl border border-rose-500/35 px-3 py-1.5 text-xs font-medium text-rose-500 hover:bg-rose-500/10"
        >
          Reset Local Progress
        </button>
      </div>
    </div>
  );
};
