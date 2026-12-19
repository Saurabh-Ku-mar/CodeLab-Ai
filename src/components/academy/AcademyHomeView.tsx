import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Code2,
  Flame,
  FolderGit2,
  Languages,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Unlock,
} from 'lucide-react';
import {
  ACADEMY_GUIDED_PROJECTS,
  ACADEMY_PRACTICE_ITEMS,
  PYTHON_COURSE,
  getAllPythonChapters,
  getTodayDailyChallenge,
} from '../../data/academy';
import { useAcademyStore } from '../../store/useAcademyStore';
import { useIdeStore } from '../../store/useIdeStore';
import type { AcademyStage } from '../../types/academy';
import { AcademyTutorDrawer } from './AcademyTutorDrawer';

interface AcademyHomeViewProps {
  onOpenLesson: (languageId: 'python', slug: string) => void;
}

const STAGES: AcademyStage[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'Professional',
  'Projects',
];

export const AcademyHomeView: React.FC<AcademyHomeViewProps> = ({ onOpenLesson }) => {
  const setActiveSection = useIdeStore((s) => s.setActiveSection);
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const setTeachingLanguage = useAcademyStore((s) => s.setTeachingLanguage);
  const revisionMode = useAcademyStore((s) => s.revisionMode);
  const setRevisionMode = useAcademyStore((s) => s.setRevisionMode);
  const isChapterUnlocked = useAcademyStore((s) => s.isChapterUnlocked);
  const completedLessonIds = useAcademyStore((s) => s.completedLessonIds);
  const solvedPracticeIds = useAcademyStore((s) => s.solvedPracticeIds);
  const completedProjectIds = useAcademyStore((s) => s.completedProjectIds);
  const streakDays = useAcademyStore((s) => s.streakDays);
  const dailyLessonsGoal = useAcademyStore((s) => s.dailyLessonsGoal);
  const weeklyActivity = useAcademyStore((s) => s.weeklyActivity);
  const activeLessonSlug = useAcademyStore((s) => s.activeLessonSlug);
  const openTutorDrawer = useAcademyStore((s) => s.openTutorDrawer);

  const [selectedStage, setSelectedStage] = useState<'ALL' | AcademyStage>('ALL');
  const allChapters = useMemo(() => getAllPythonChapters(), []);
  const dailyChallenge = useMemo(() => getTodayDailyChallenge(), []);
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayActions = weeklyActivity[todayIso] ?? 0;

  const pct = allChapters.length
    ? Math.round((completedLessonIds.length / allChapters.length) * 100)
    : 0;

  const nextChapter =
    allChapters.find((c) => !completedLessonIds.includes(c.id)) ?? allChapters[0];

  const visibleModules =
    selectedStage === 'ALL'
      ? PYTHON_COURSE.modules
      : PYTHON_COURSE.modules.filter((m) => m.stage === selectedStage);

  const isHi = teachingLanguage === 'hinglish';

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 pb-16 sm:p-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-[#091426] via-[#0B1B33] to-[#050B16] p-6 text-slate-100 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
              <Code2 className="h-3.5 w-3.5" />
              <span>CodeLab AI · Python-Only Academy · 40 Chapters</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {isHi
                ? 'शून्य से Professional Python सीखें — English और हिंदी में'
                : 'Master Python from Zero to Production'}
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              {isHi
                ? '5 चरण, 40 practical chapters, runnable Pyodide code, MCQs, debugging exercises और 8 असली Python projects — बिल्कुल मुफ्त।'
                : 'Structured 5-stage curriculum with 40 hands-on chapters, live browser Pyodide execution, bilingual explanations, quizzes, and 8 real-world projects.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  onOpenLesson('python', nextChapter?.slug || activeLessonSlug)
                }
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-cyan-500 px-4 text-sm font-semibold text-[#04101d] transition-colors hover:bg-cyan-400"
              >
                <Play className="h-4 w-4" />
                <span>
                  {completedLessonIds.length === 0
                    ? isHi
                      ? 'Chapter 1 से शुरू करें'
                      : 'Start Chapter 1'
                    : isHi
                      ? `जारी रखें: Ch ${nextChapter.chapterNumber}`
                      : `Continue: Ch ${nextChapter.chapterNumber}`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => openTutorDrawer()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 text-sm font-medium text-cyan-200 hover:bg-cyan-500/20"
              >
                <Sparkles className="h-4 w-4" />
                <span>{isHi ? 'AI Python Tutor' : 'AI Python Tutor'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('playground')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/60 px-4 text-sm font-medium text-slate-200 hover:border-cyan-500/40"
              >
                <span>Open Python IDE</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Bilingual + Revision Controls */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#050B16] p-1">
              <Languages className="ml-2 mr-1 h-4 w-4 text-cyan-400" />
              <button
                type="button"
                onClick={() => setTeachingLanguage('en')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  !isHi ? 'bg-cyan-500 text-[#04101d]' : 'text-slate-300 hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setTeachingLanguage('hinglish')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isHi ? 'bg-cyan-500 text-[#04101d]' : 'text-slate-300 hover:text-white'
                }`}
              >
                हिंदी
              </button>
            </div>

            <button
              type="button"
              onClick={() => setRevisionMode(!revisionMode)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                revisionMode
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-700 bg-[#050B16] text-slate-300 hover:border-cyan-500/40'
              }`}
            >
              {revisionMode ? <Unlock className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
              <span>{revisionMode ? 'Revision Mode: ON (All Open)' : 'Revision Mode: Sequential'}</span>
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-700/60 bg-[#050B16]/70 p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
              <span>{isHi ? 'प्रगति' : 'Chapters Done'}</span>
            </div>
            <div className="mt-1 text-xl font-bold text-white tabular-nums">
              {completedLessonIds.length} / {allChapters.length}
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-cyan-400 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="rounded-xl border border-slate-700/60 bg-[#050B16]/70 p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              <span>{isHi ? 'लगातार दिन' : 'Daily Streak'}</span>
            </div>
            <div className="mt-1 text-xl font-bold text-white tabular-nums">
              {streakDays} {streakDays === 1 ? 'day' : 'days'}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              Today: {todayActions}/{dailyLessonsGoal} goal
            </div>
          </div>

          <div className="rounded-xl border border-slate-700/60 bg-[#050B16]/70 p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Target className="h-3.5 w-3.5 text-teal-400" />
              <span>{isHi ? 'अभ्यास' : 'Practice Solved'}</span>
            </div>
            <div className="mt-1 text-xl font-bold text-white tabular-nums">
              {solvedPracticeIds.length} / {ACADEMY_PRACTICE_ITEMS.length}
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('academy-practice')}
              className="mt-1 text-[11px] font-medium text-cyan-400 hover:underline"
            >
              Open Practice Lab →
            </button>
          </div>

          <div className="rounded-xl border border-slate-700/60 bg-[#050B16]/70 p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <FolderGit2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>{isHi ? 'प्रोजेक्ट्स' : 'Guided Projects'}</span>
            </div>
            <div className="mt-1 text-xl font-bold text-white tabular-nums">
              {completedProjectIds.length} / {ACADEMY_GUIDED_PROJECTS.length}
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('academy-projects')}
              className="mt-1 text-[11px] font-medium text-cyan-400 hover:underline"
            >
              Browse Projects →
            </button>
          </div>
        </div>
      </section>

      {/* Quick Sub-Nav + Daily Challenge */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-wrap items-center gap-2 lg:col-span-2">
          <button
            type="button"
            onClick={() => setActiveSection('academy-practice')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-100"
          >
            <Code2 className="h-4 w-4 text-cyan-500" />
            <span>Practice & Daily Challenge</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('academy-projects')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-100"
          >
            <FolderGit2 className="h-4 w-4 text-teal-500" />
            <span>Guided Python Projects</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('academy-progress')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-100"
          >
            <Award className="h-4 w-4 text-emerald-500" />
            <span>Weekly Report & Badges</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('reminders')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-100"
          >
            <Flame className="h-4 w-4 text-amber-500" />
            <span>Daily Reminders</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveSection('academy-practice')}
          className="flex items-center justify-between gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3.5 text-left transition-colors hover:bg-cyan-500/15"
        >
          <div>
            <div className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
              Today&apos;s Python Challenge (+{dailyChallenge.xpReward} XP)
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              {dailyChallenge.title}
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-300" />
        </button>
      </div>

      {/* Stage Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(['ALL', ...STAGES] as const).map((stage) => (
          <button
            key={stage}
            type="button"
            onClick={() => setSelectedStage(stage)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              selectedStage === stage
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                : 'border-slate-200 bg-white text-slate-600 hover:border-cyan-500/40 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-300'
            }`}
          >
            {stage === 'ALL' ? 'All 5 Stages (40 Chapters)' : stage}
          </button>
        ))}
      </div>

      {/* Stage Modules & Chapters */}
      <div className="space-y-6">
        {visibleModules.map((mod) => {
          const doneInStage = mod.lessons.filter((l) => completedLessonIds.includes(l.id)).length;
          return (
            <section
              key={mod.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]"
            >
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {mod.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-[#A8B6C8]">
                    {isHi ? mod.summary.hinglish : mod.summary.en}
                  </p>
                </div>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-700 dark:bg-[#101D30] dark:text-cyan-300">
                  {doneInStage} / {mod.lessons.length} done
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {mod.lessons.map((ch) => {
                  const done = completedLessonIds.includes(ch.id);
                  const unlocked = isChapterUnlocked(ch.chapterNumber);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onOpenLesson('python', ch.slug)}
                      className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                        done
                          ? 'border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-400'
                          : unlocked
                            ? 'border-slate-200 bg-slate-50 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#101D30] dark:hover:border-cyan-400'
                            : 'cursor-not-allowed border-slate-200/70 bg-slate-100/60 opacity-60 dark:border-[#16233A] dark:bg-[#050B16]/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
                            CH {String(ch.chapterNumber).padStart(2, '0')}
                          </span>
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : !unlocked ? (
                            <Lock className="h-3.5 w-3.5 text-slate-400" />
                          ) : (
                            <span className="text-[11px] text-slate-400 tabular-nums">
                              {ch.estimatedMinutes}m
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-xs font-bold leading-snug text-slate-900 dark:text-[#F1F5F9]">
                          {ch.title.replace(/^Chapter \d+:\s*/, '')}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-[#A8B6C8]">
                          {isHi ? ch.intro.hinglish : ch.intro.en}
                        </p>
                      </div>
                      <div className="mt-3 text-[11px] font-semibold text-cyan-700 dark:text-cyan-400">
                        {done
                          ? isHi
                            ? 'दोबारा पढ़ें →'
                            : 'Review →'
                          : unlocked
                            ? isHi
                              ? 'शुरू करें →'
                              : 'Start Lesson →'
                            : isHi
                              ? `Ch ${ch.chapterNumber - 1} पूरा करें`
                              : `Complete Ch ${ch.chapterNumber - 1}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <AcademyTutorDrawer languageId="python" lessonTitle={nextChapter?.title} />
    </div>
  );
};
