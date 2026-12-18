import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Code2,
  Flame,
  FolderKanban,
  GraduationCap,
  Languages,
  Play,
  Search,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  ACADEMY_ACHIEVEMENTS,
  ACADEMY_COURSES,
  getAllLessonsForCourse,
  getCourseById,
  getLessonBySlug,
  getTodayDailyChallenge,
  getTotalAcademyLessonsCount,
} from '../../data/academy';
import { useAcademyStore } from '../../store/useAcademyStore';
import type { AcademyDifficulty, AcademyLanguageId } from '../../types/academy';
import { FileTypeBadge } from '../FileTypeBadge';

interface AcademyHomeViewProps {
  onOpenCourse: (languageId: AcademyLanguageId, lessonSlug?: string) => void;
  onOpenPractice: () => void;
  onOpenProjects: () => void;
  onOpenProgress: () => void;
}

export const AcademyHomeView: React.FC<AcademyHomeViewProps> = ({
  onOpenCourse,
  onOpenPractice,
  onOpenProjects,
  onOpenProgress,
}) => {
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const setTeachingLanguage = useAcademyStore((s) => s.setTeachingLanguage);
  const activeLanguageId = useAcademyStore((s) => s.activeLanguageId);
  const activeLessonSlug = useAcademyStore((s) => s.activeLessonSlug);
  const completedLessonIds = useAcademyStore((s) => s.completedLessonIds);
  const streakDays = useAcademyStore((s) => s.streakDays);
  const unlockedAchievementIds = useAcademyStore((s) => s.unlockedAchievementIds);
  const openTutorDrawer = useAcademyStore((s) => s.openTutorDrawer);

  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'All' | AcademyDifficulty>('All');
  const [runtimeFilter, setRuntimeFilter] = useState<'all' | 'browser' | 'sandbox'>('all');

  const totalLessons = getTotalAcademyLessonsCount();
  const activeCourse = getCourseById(activeLanguageId);
  const activeLesson = getLessonBySlug(activeLanguageId, activeLessonSlug);
  const dailyChallenge = getTodayDailyChallenge();

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ACADEMY_COURSES.filter((course) => {
      if (levelFilter !== 'All' && course.level !== levelFilter) return false;
      if (runtimeFilter === 'browser' && !course.browserRunnable) return false;
      if (runtimeFilter === 'sandbox' && !course.sandboxRequired) return false;
      if (!q) return true;
      const haystack = `${course.title} ${course.tagline.en} ${course.tagline.hinglish} ${course.shortDescription.en}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [searchQuery, levelFilter, runtimeFilter]);

  const recentAchievements = ACADEMY_ACHIEVEMENTS.filter((a) =>
    unlockedAchievementIds.includes(a.id)
  ).slice(0, 3);

  const overallPercent =
    totalLessons > 0 ? Math.round((completedLessonIds.length / totalLessons) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 md:px-6 md:py-8">
      {/* Academy Welcome Hero */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400">
              <GraduationCap className="h-4 w-4" />
              <span>CodeLab Academy · Beginner-First Learning Platform</span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 md:text-3xl dark:text-[#F1F5F9]">
              {teachingLanguage === 'hinglish'
                ? 'Bilkul zero se coding seekho — English aur Hinglish dono mein.'
                : 'Learn programming from absolute zero — in clear English or Hinglish.'}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
              {teachingLanguage === 'hinglish'
                ? '9 programming languages, interactive code examples, practice quizzes, guided real-world projects aur AI Personal Tutor—sab ek hi workspace mein.'
                : 'Master 9 foundational languages with step-by-step explanations, everyday analogies, live browser execution, interactive practice, and guided projects.'}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenCourse(activeLanguageId, activeLesson?.slug)}
                className="flex min-h-[42px] items-center gap-2 rounded-lg bg-cyan-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500"
              >
                <Play className="h-4 w-4" />
                <span>
                  {completedLessonIds.length > 0
                    ? `Continue ${activeCourse.title}`
                    : 'Start Learning Python'}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenPractice}
                className="flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]"
              >
                <Target className="h-4 w-4 text-cyan-500" />
                <span>Practice Arena</span>
              </button>
              <button
                type="button"
                onClick={() => openTutorDrawer()}
                className="flex min-h-[42px] items-center gap-2 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-4 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300"
              >
                <Sparkles className="h-4 w-4" />
                <span>Ask AI Tutor</span>
              </button>
            </div>
          </div>

          {/* Persistent Teaching Language Switcher + Compact Progress */}
          <div className="w-full shrink-0 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 lg:w-72 dark:border-[#1E2D45] dark:bg-[#101D30]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-[#F1F5F9]">
                <Languages className="h-4 w-4 text-cyan-500" />
                <span>Teaching Language</span>
              </span>
              <span className="text-[11px] text-slate-500 dark:text-[#A8B6C8]">Saved</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-white p-1 dark:border-[#1E2D45] dark:bg-[#050B16]">
              <button
                type="button"
                onClick={() => setTeachingLanguage('en')}
                className={`min-h-[36px] rounded-md text-xs font-semibold transition-colors ${
                  teachingLanguage === 'en'
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B6C8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setTeachingLanguage('hinglish')}
                className={`min-h-[36px] rounded-md text-xs font-semibold transition-colors ${
                  teachingLanguage === 'hinglish'
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B6C8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                Hinglish
              </button>
            </div>

            <div className="border-t border-slate-200 pt-3 dark:border-[#1E2D45]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-[#A8B6C8]">Course Progress</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                  {completedLessonIds.length}/{totalLessons} ({overallPercent}%)
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-[#050B16]">
                <div
                  className="h-full bg-cyan-500 transition-all"
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600 dark:text-[#A8B6C8]">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  {streakDays} day streak
                </span>
                <button
                  type="button"
                  onClick={onOpenProgress}
                  className="font-medium text-cyan-600 hover:underline dark:text-cyan-400"
                >
                  My Progress →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recommended Start + Daily Challenge + Achievements Row */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400">
            <BookOpen className="h-4 w-4" />
            <span>Recommended for Absolute Beginners</span>
          </div>
          <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
            Python Programming · Lesson 1
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
            {teachingLanguage === 'hinglish'
              ? 'Clean English-jaisi syntax aur instant browser run ke saath zero se shuru karne ke liye best course.'
              : 'Crystal-clear syntax, zero setup, and instant browser execution make Python ideal for your first line of code.'}
          </p>
          <button
            type="button"
            onClick={() => onOpenCourse('python', 'what-is-python-and-print')}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
          >
            <span>Start Lesson 1 (8 mins)</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <span className="flex items-center gap-1.5">
              <Code2 className="h-4 w-4" />
              <span>Today’s Daily Challenge</span>
            </span>
            <span className="font-mono tabular-nums">+{dailyChallenge.xpReward} XP</span>
          </div>
          <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
            {dailyChallenge.title}
          </h2>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
            {dailyChallenge.prompt[teachingLanguage]}
          </p>
          <button
            type="button"
            onClick={onOpenProgress}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
          >
            <span>Solve in Progress Hub</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-500">
            <span className="flex items-center gap-1.5">
              <Award className="h-4 w-4" />
              <span>Recent Achievements</span>
            </span>
            <button
              type="button"
              onClick={onOpenProjects}
              className="flex items-center gap-1 text-cyan-600 hover:underline dark:text-cyan-400"
            >
              <FolderKanban className="h-3.5 w-3.5" />
              <span>27 Projects</span>
            </button>
          </div>
          {recentAchievements.length === 0 ? (
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
              {teachingLanguage === 'hinglish'
                ? 'Apna pehla lesson ya quiz complete karo aur apna pehla badge unlock karo!'
                : 'Complete your first lesson or quiz to unlock your first achievement badge.'}
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-[#F1F5F9]">
              {recentAchievements.map((badge) => (
                <li key={badge.id} className="truncate font-medium">
                  · {badge.title}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={onOpenProgress}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
          >
            <span>View All Milestones</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-[#F1F5F9]">
              All 9 Learning Tracks
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
              Zero-to-practical structured courses covering web, scripting, OOP, and systems programming.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56 sm:flex-initial">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter courses..."
                aria-label="Filter courses"
                className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#F1F5F9]"
              />
            </div>

            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as 'All' | AcademyDifficulty)}
              aria-label="Filter by difficulty level"
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#F1F5F9]"
            >
              <option value="All">All Levels</option>
              <option value="Beginner">Beginner Start</option>
              <option value="Intermediate">Intermediate</option>
            </select>

            <select
              value={runtimeFilter}
              onChange={(e) => setRuntimeFilter(e.target.value as 'all' | 'browser' | 'sandbox')}
              aria-label="Filter by runtime support"
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#F1F5F9]"
            >
              <option value="all">All Runtimes</option>
              <option value="browser">Instant Browser Run</option>
              <option value="sandbox">Compiled / Sandbox</option>
            </select>
          </div>
        </div>

        {/* 9 Language Cards Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course) => {
            const lessons = getAllLessonsForCourse(course.id);
            const doneCount = lessons.filter((l) => completedLessonIds.includes(l.id)).length;
            const pct = lessons.length > 0 ? Math.round((doneCount / lessons.length) * 100) : 0;

            return (
              <article
                key={course.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-cyan-500/60 dark:border-[#1E2D45] dark:bg-[#091426]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileTypeBadge language={course.id} />
                      <h3 className="text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
                        {course.title}
                      </h3>
                    </div>
                  </div>

                  {/* Unboxed metadata strip per frontend-design discipline */}
                  <p className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-[#718096]">
                    {course.level} · {lessons.length} lessons · ~{course.totalEstimatedHours}h ·{' '}
                    {course.runtimeLabel}
                  </p>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                    {course.shortDescription[teachingLanguage]}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-slate-100 pt-3.5 dark:border-[#1E2D45]">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#A8B6C8]">
                      <span>Progress</span>
                      <span className="font-mono tabular-nums">
                        {doneCount}/{lessons.length} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-[#050B16]">
                      <div className="h-full bg-cyan-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenCourse(course.id)}
                    className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-cyan-500"
                  >
                    <span>{doneCount > 0 ? 'Continue Learning' : 'Start Learning'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
