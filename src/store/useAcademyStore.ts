import { create } from 'zustand';
import { getAllPythonChapters, getChapterBySlug, isAcademyLanguageId } from '../data/academy';
import { getSupabaseClient } from '../lib/supabase/client';
import type { AcademyLanguageId, TeachingLanguage } from '../types/academy';
import { useAuthStore } from './useAuthStore';

const STORAGE_KEY = 'codelab_academy_progress_v2';

export interface QuizScoreRecord {
  score: number;
  total: number;
  updatedAt: number;
}

export interface PythonSubmissionRecord {
  id: string;
  targetId: string;
  kind: 'exercise' | 'practice' | 'daily' | 'test';
  passed: boolean;
  code: string;
  outputPreview: string;
  createdAt: number;
}

export interface ReminderPreferences {
  enabled: boolean;
  timeLocal: string; // HH:MM
  days: string[]; // ['Mon', 'Tue', ...]
  pushOptIn: boolean;
  lastRemindedDate: string | null;
}

export interface AcademyProgressSnapshot {
  teachingLanguage: TeachingLanguage;
  activeLanguageId: AcademyLanguageId;
  activeLessonSlug: string;
  revisionMode: boolean;
  dailyTargetMinutes: number;
  dailyLessonsGoal: number;
  weeklyActivity: Record<string, number>;
  completedLessonIds: string[];
  completedExerciseIds: string[];
  solvedPracticeIds: string[];
  practiceAttempts: Record<string, number>;
  completedProjectIds: string[];
  projectChecklists: Record<string, boolean[]>;
  solvedDailyIds: string[];
  quizScores: Record<string, QuizScoreRecord>;
  submissions: PythonSubmissionRecord[];
  reminderPrefs: ReminderPreferences;
  streakDays: number;
  lastActiveDate: string | null;
  totalLearningSeconds: number;
  unlockedAchievementIds: string[];
  updatedAt: number;
}

export interface AcademyState extends AcademyProgressSnapshot {
  syncState: 'local' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  lastSyncedAt: number | null;
  tutorOpen: boolean;
  tutorInitialPrompt: string | null;

  setTeachingLanguage: (lang: TeachingLanguage) => void;
  setActiveCourseLesson: (languageId: AcademyLanguageId, lessonSlug?: string) => void;
  setRevisionMode: (enabled: boolean) => void;
  setDailyGoals: (minutes: number, lessonsPerDay: number) => void;
  updateReminderPrefs: (patch: Partial<ReminderPreferences>) => void;
  isChapterUnlocked: (chapterNumber: number) => boolean;
  markLessonComplete: (lessonId: string) => void;
  recordQuizScore: (lessonId: string, score: number, total: number) => void;
  markExerciseComplete: (exerciseId: string) => void;
  recordPracticeAttempt: (practiceId: string, solved: boolean) => void;
  recordSubmission: (entry: Omit<PythonSubmissionRecord, 'id' | 'createdAt'>) => void;
  toggleProjectStep: (projectId: string, stepIdx: number, totalSteps: number) => void;
  markProjectComplete: (projectId: string) => void;
  markDailyChallengeSolved: (challengeId: string) => void;
  addLearningSeconds: (seconds: number) => void;
  openTutorDrawer: (initialPrompt?: string | null) => void;
  closeTutorDrawer: () => void;
  syncWithCloud: () => Promise<void>;
  resetProgress: () => void;
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function computeNextStreak(
  currentStreak: number,
  lastActiveDate: string | null,
  today: string
): { streakDays: number; lastActiveDate: string } {
  if (!lastActiveDate) {
    return { streakDays: 1, lastActiveDate: today };
  }
  if (lastActiveDate === today) {
    return { streakDays: Math.max(1, currentStreak), lastActiveDate: today };
  }
  const prevMs = Date.parse(`${lastActiveDate}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  const diffDays = Math.round((todayMs - prevMs) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) {
    return { streakDays: currentStreak + 1, lastActiveDate: today };
  }
  return { streakDays: 1, lastActiveDate: today };
}

function bumpWeeklyActivity(prev: Record<string, number>, today: string): Record<string, number> {
  const next = { ...prev, [today]: (prev[today] ?? 0) + 1 };
  const cutoff = Date.now() - 35 * 86_400_000;
  for (const key of Object.keys(next)) {
    const ms = Date.parse(`${key}T00:00:00Z`);
    if (Number.isFinite(ms) && ms < cutoff) delete next[key];
  }
  return next;
}

function computeUnlockedAchievements(snap: AcademyProgressSnapshot): string[] {
  const unlocked = new Set(snap.unlockedAchievementIds);
  if (snap.completedLessonIds.length >= 1) unlocked.add('first-lesson');

  const hasPerfectQuiz = Object.values(snap.quizScores).some(
    (q) => q.total > 0 && q.score === q.total
  );
  if (hasPerfectQuiz) unlocked.add('quiz-ace');

  if (snap.solvedPracticeIds.length + snap.completedExerciseIds.length >= 3) {
    unlocked.add('practice-solver');
  }
  if (snap.completedProjectIds.length >= 1) unlocked.add('project-builder');
  if (snap.completedLessonIds.length >= 8) unlocked.add('stage-master');
  if (snap.solvedDailyIds.length >= 1 || snap.streakDays >= 2) {
    unlocked.add('daily-streak');
  }
  return Array.from(unlocked);
}

const DEFAULT_REMINDERS: ReminderPreferences = {
  enabled: false,
  timeLocal: '19:00',
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  pushOptIn: false,
  lastRemindedDate: null,
};

function createInitialSnapshot(): AcademyProgressSnapshot {
  const firstSlug = getAllPythonChapters()[0]?.slug ?? 'what-is-python-and-print';
  return {
    teachingLanguage: 'en',
    activeLanguageId: 'python',
    activeLessonSlug: firstSlug,
    revisionMode: false,
    dailyTargetMinutes: 30,
    dailyLessonsGoal: 1,
    weeklyActivity: {},
    completedLessonIds: [],
    completedExerciseIds: [],
    solvedPracticeIds: [],
    practiceAttempts: {},
    completedProjectIds: [],
    projectChecklists: {},
    solvedDailyIds: [],
    quizScores: {},
    submissions: [],
    reminderPrefs: { ...DEFAULT_REMINDERS },
    streakDays: 0,
    lastActiveDate: null,
    totalLearningSeconds: 0,
    unlockedAchievementIds: [],
    updatedAt: 0,
  };
}

function loadFromLocalStorage(): AcademyProgressSnapshot {
  const fallback = createInitialSnapshot();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem('codelab_academy_progress_v1');
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AcademyProgressSnapshot>;
    const validLesson = getChapterBySlug(parsed.activeLessonSlug);
    return {
      teachingLanguage: parsed.teachingLanguage === 'hinglish' ? 'hinglish' : 'en',
      activeLanguageId:
        parsed.activeLanguageId && isAcademyLanguageId(parsed.activeLanguageId)
          ? parsed.activeLanguageId
          : 'python',
      activeLessonSlug: validLesson?.slug || fallback.activeLessonSlug,
      revisionMode: Boolean(parsed.revisionMode),
      dailyTargetMinutes:
        typeof parsed.dailyTargetMinutes === 'number' && parsed.dailyTargetMinutes >= 5
          ? parsed.dailyTargetMinutes
          : 30,
      dailyLessonsGoal:
        typeof parsed.dailyLessonsGoal === 'number' && parsed.dailyLessonsGoal >= 1
          ? parsed.dailyLessonsGoal
          : 1,
      weeklyActivity:
        parsed.weeklyActivity && typeof parsed.weeklyActivity === 'object'
          ? parsed.weeklyActivity
          : {},
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? parsed.completedLessonIds.filter((id) => id.startsWith('python:'))
        : [],
      completedExerciseIds: Array.isArray(parsed.completedExerciseIds)
        ? parsed.completedExerciseIds.filter((id) => id.startsWith('python:'))
        : [],
      solvedPracticeIds: Array.isArray(parsed.solvedPracticeIds) ? parsed.solvedPracticeIds : [],
      practiceAttempts:
        parsed.practiceAttempts && typeof parsed.practiceAttempts === 'object'
          ? parsed.practiceAttempts
          : {},
      completedProjectIds: Array.isArray(parsed.completedProjectIds) ? parsed.completedProjectIds : [],
      projectChecklists:
        parsed.projectChecklists && typeof parsed.projectChecklists === 'object'
          ? parsed.projectChecklists
          : {},
      solvedDailyIds: Array.isArray(parsed.solvedDailyIds) ? parsed.solvedDailyIds : [],
      quizScores:
        parsed.quizScores && typeof parsed.quizScores === 'object' ? parsed.quizScores : {},
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions.slice(0, 50) : [],
      reminderPrefs:
        parsed.reminderPrefs && typeof parsed.reminderPrefs === 'object'
          ? { ...DEFAULT_REMINDERS, ...parsed.reminderPrefs }
          : { ...DEFAULT_REMINDERS },
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
      lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : null,
      totalLearningSeconds:
        typeof parsed.totalLearningSeconds === 'number' ? parsed.totalLearningSeconds : 0,
      unlockedAchievementIds: Array.isArray(parsed.unlockedAchievementIds)
        ? parsed.unlockedAchievementIds
        : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return fallback;
  }
}

function saveToLocalStorage(snap: AcademyProgressSnapshot): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
  } catch {
    // Ignore quota errors
  }
}

function extractSnapshot(state: AcademyState): AcademyProgressSnapshot {
  return {
    teachingLanguage: state.teachingLanguage,
    activeLanguageId: state.activeLanguageId,
    activeLessonSlug: state.activeLessonSlug,
    revisionMode: state.revisionMode,
    dailyTargetMinutes: state.dailyTargetMinutes,
    dailyLessonsGoal: state.dailyLessonsGoal,
    weeklyActivity: state.weeklyActivity,
    completedLessonIds: state.completedLessonIds,
    completedExerciseIds: state.completedExerciseIds,
    solvedPracticeIds: state.solvedPracticeIds,
    practiceAttempts: state.practiceAttempts,
    completedProjectIds: state.completedProjectIds,
    projectChecklists: state.projectChecklists,
    solvedDailyIds: state.solvedDailyIds,
    quizScores: state.quizScores,
    submissions: state.submissions,
    reminderPrefs: state.reminderPrefs,
    streakDays: state.streakDays,
    lastActiveDate: state.lastActiveDate,
    totalLearningSeconds: state.totalLearningSeconds,
    unlockedAchievementIds: state.unlockedAchievementIds,
    updatedAt: state.updatedAt,
  };
}

export function mergeAcademySnapshots(
  local: AcademyProgressSnapshot,
  remote: Partial<AcademyProgressSnapshot> & { updatedAt: number }
): AcademyProgressSnapshot {
  const remoteIsNewer = remote.updatedAt > local.updatedAt;
  const mergedQuizScores: Record<string, QuizScoreRecord> = { ...local.quizScores };
  if (remote.quizScores) {
    for (const [k, rRec] of Object.entries(remote.quizScores)) {
      const lRec = mergedQuizScores[k];
      if (!lRec || rRec.score > lRec.score || rRec.updatedAt > lRec.updatedAt) {
        mergedQuizScores[k] = rRec;
      }
    }
  }

  const mergedChecklists: Record<string, boolean[]> = { ...local.projectChecklists };
  if (remote.projectChecklists) {
    for (const [projId, rSteps] of Object.entries(remote.projectChecklists)) {
      const lSteps = mergedChecklists[projId] ?? [];
      const len = Math.max(lSteps.length, rSteps.length);
      mergedChecklists[projId] = Array.from({ length: len }, (_, i) => Boolean(lSteps[i] || rSteps[i]));
    }
  }

  const mergedPracticeAttempts: Record<string, number> = { ...local.practiceAttempts };
  if (remote.practiceAttempts) {
    for (const [k, rCount] of Object.entries(remote.practiceAttempts)) {
      mergedPracticeAttempts[k] = Math.max(mergedPracticeAttempts[k] ?? 0, rCount);
    }
  }

  const mergedWeekly: Record<string, number> = { ...local.weeklyActivity };
  if (remote.weeklyActivity) {
    for (const [day, count] of Object.entries(remote.weeklyActivity)) {
      mergedWeekly[day] = Math.max(mergedWeekly[day] ?? 0, count);
    }
  }

  const merged: AcademyProgressSnapshot = {
    teachingLanguage: remoteIsNewer
      ? remote.teachingLanguage ?? local.teachingLanguage
      : local.teachingLanguage,
    activeLanguageId: 'python',
    activeLessonSlug: remoteIsNewer
      ? remote.activeLessonSlug ?? local.activeLessonSlug
      : local.activeLessonSlug,
    revisionMode: remoteIsNewer ? remote.revisionMode ?? local.revisionMode : local.revisionMode,
    dailyTargetMinutes: remoteIsNewer
      ? remote.dailyTargetMinutes ?? local.dailyTargetMinutes
      : local.dailyTargetMinutes,
    dailyLessonsGoal: remoteIsNewer
      ? remote.dailyLessonsGoal ?? local.dailyLessonsGoal
      : local.dailyLessonsGoal,
    weeklyActivity: mergedWeekly,
    completedLessonIds: Array.from(
      new Set([...local.completedLessonIds, ...(remote.completedLessonIds ?? [])])
    ),
    completedExerciseIds: Array.from(
      new Set([...local.completedExerciseIds, ...(remote.completedExerciseIds ?? [])])
    ),
    solvedPracticeIds: Array.from(
      new Set([...local.solvedPracticeIds, ...(remote.solvedPracticeIds ?? [])])
    ),
    practiceAttempts: mergedPracticeAttempts,
    completedProjectIds: Array.from(
      new Set([...local.completedProjectIds, ...(remote.completedProjectIds ?? [])])
    ),
    projectChecklists: mergedChecklists,
    solvedDailyIds: Array.from(new Set([...local.solvedDailyIds, ...(remote.solvedDailyIds ?? [])])),
    quizScores: mergedQuizScores,
    submissions: local.submissions,
    reminderPrefs: local.reminderPrefs,
    streakDays: Math.max(local.streakDays, remote.streakDays ?? 0),
    lastActiveDate:
      !local.lastActiveDate || (remote.lastActiveDate && remote.lastActiveDate > local.lastActiveDate)
        ? remote.lastActiveDate ?? local.lastActiveDate
        : local.lastActiveDate,
    totalLearningSeconds: Math.max(
      local.totalLearningSeconds,
      remote.totalLearningSeconds ?? 0
    ),
    unlockedAchievementIds: Array.from(
      new Set([...local.unlockedAchievementIds, ...(remote.unlockedAchievementIds ?? [])])
    ),
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
  };

  merged.unlockedAchievementIds = computeUnlockedAchievements(merged);
  return merged;
}

const initialSnap = loadFromLocalStorage();

export const useAcademyStore = create<AcademyState>((set, get) => {
  const commit = (updater: (prev: AcademyProgressSnapshot) => AcademyProgressSnapshot) => {
    const prevSnap = extractSnapshot(get());
    const nextRaw = updater(prevSnap);
    const next: AcademyProgressSnapshot = {
      ...nextRaw,
      updatedAt: Date.now(),
      unlockedAchievementIds: computeUnlockedAchievements(nextRaw),
    };
    saveToLocalStorage(next);
    set(next);
    if (useAuthStore.getState().user && getSupabaseClient()) {
      void get().syncWithCloud();
    }
  };

  return {
    ...initialSnap,
    syncState: 'local',
    syncError: null,
    lastSyncedAt: null,
    tutorOpen: false,
    tutorInitialPrompt: null,

    setTeachingLanguage: (lang) =>
      commit((s) => ({ ...s, teachingLanguage: lang })),

    setActiveCourseLesson: (_languageId, lessonSlug) =>
      commit((s) => {
        const lesson = getChapterBySlug(lessonSlug);
        return {
          ...s,
          activeLanguageId: 'python',
          activeLessonSlug: lesson?.slug || s.activeLessonSlug,
        };
      }),

    setRevisionMode: (enabled) =>
      commit((s) => ({ ...s, revisionMode: enabled })),

    setDailyGoals: (minutes, lessonsPerDay) =>
      commit((s) => ({
        ...s,
        dailyTargetMinutes: Math.max(5, Math.min(240, minutes)),
        dailyLessonsGoal: Math.max(1, Math.min(10, lessonsPerDay)),
      })),

    updateReminderPrefs: (patch) =>
      commit((s) => ({
        ...s,
        reminderPrefs: { ...s.reminderPrefs, ...patch },
      })),

    isChapterUnlocked: (chapterNumber) => {
      const state = get();
      if (state.revisionMode || chapterNumber <= 1) return true;
      const chapters = getAllPythonChapters();
      const prev = chapters.find((ch) => ch.chapterNumber === chapterNumber - 1);
      if (!prev) return true;
      return state.completedLessonIds.includes(prev.id);
    },

    markLessonComplete: (lessonId) =>
      commit((s) => {
        const today = getTodayIsoDate();
        const streak = computeNextStreak(s.streakDays, s.lastActiveDate, today);
        const completedLessonIds = s.completedLessonIds.includes(lessonId)
          ? s.completedLessonIds
          : [...s.completedLessonIds, lessonId];
        return {
          ...s,
          completedLessonIds,
          weeklyActivity: bumpWeeklyActivity(s.weeklyActivity, today),
          streakDays: streak.streakDays,
          lastActiveDate: streak.lastActiveDate,
        };
      }),

    recordQuizScore: (lessonId, score, total) =>
      commit((s) => {
        const today = getTodayIsoDate();
        const streak = computeNextStreak(s.streakDays, s.lastActiveDate, today);
        const prev = s.quizScores[lessonId];
        return {
          ...s,
          quizScores: {
            ...s.quizScores,
            [lessonId]: {
              score: prev ? Math.max(prev.score, score) : score,
              total,
              updatedAt: Date.now(),
            },
          },
          weeklyActivity: bumpWeeklyActivity(s.weeklyActivity, today),
          streakDays: streak.streakDays,
          lastActiveDate: streak.lastActiveDate,
        };
      }),

    markExerciseComplete: (exerciseId) =>
      commit((s) => {
        const today = getTodayIsoDate();
        const streak = computeNextStreak(s.streakDays, s.lastActiveDate, today);
        return {
          ...s,
          completedExerciseIds: s.completedExerciseIds.includes(exerciseId)
            ? s.completedExerciseIds
            : [...s.completedExerciseIds, exerciseId],
          weeklyActivity: bumpWeeklyActivity(s.weeklyActivity, today),
          streakDays: streak.streakDays,
          lastActiveDate: streak.lastActiveDate,
        };
      }),

    recordPracticeAttempt: (practiceId, solved) =>
      commit((s) => {
        const today = getTodayIsoDate();
        const streak = computeNextStreak(s.streakDays, s.lastActiveDate, today);
        return {
          ...s,
          practiceAttempts: {
            ...s.practiceAttempts,
            [practiceId]: (s.practiceAttempts[practiceId] || 0) + 1,
          },
          solvedPracticeIds:
            solved && !s.solvedPracticeIds.includes(practiceId)
              ? [...s.solvedPracticeIds, practiceId]
              : s.solvedPracticeIds,
          weeklyActivity: solved ? bumpWeeklyActivity(s.weeklyActivity, today) : s.weeklyActivity,
          streakDays: streak.streakDays,
          lastActiveDate: streak.lastActiveDate,
        };
      }),

    recordSubmission: (entry) =>
      commit((s) => ({
        ...s,
        submissions: [
          {
            ...entry,
            id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            createdAt: Date.now(),
          },
          ...s.submissions,
        ].slice(0, 50),
      })),

    toggleProjectStep: (projectId, stepIdx, totalSteps) =>
      commit((s) => {
        const existing = s.projectChecklists[projectId] ?? Array(totalSteps).fill(false);
        const nextArr = Array.from({ length: Math.max(totalSteps, existing.length) }, (_, i) =>
          i === stepIdx ? !existing[i] : Boolean(existing[i])
        );
        return {
          ...s,
          projectChecklists: { ...s.projectChecklists, [projectId]: nextArr },
        };
      }),

    markProjectComplete: (projectId) =>
      commit((s) => {
        const today = getTodayIsoDate();
        const streak = computeNextStreak(s.streakDays, s.lastActiveDate, today);
        return {
          ...s,
          completedProjectIds: s.completedProjectIds.includes(projectId)
            ? s.completedProjectIds
            : [...s.completedProjectIds, projectId],
          weeklyActivity: bumpWeeklyActivity(s.weeklyActivity, today),
          streakDays: streak.streakDays,
          lastActiveDate: streak.lastActiveDate,
        };
      }),

    markDailyChallengeSolved: (challengeId) =>
      commit((s) => {
        const today = getTodayIsoDate();
        const streak = computeNextStreak(s.streakDays, s.lastActiveDate, today);
        return {
          ...s,
          solvedDailyIds: s.solvedDailyIds.includes(challengeId)
            ? s.solvedDailyIds
            : [...s.solvedDailyIds, challengeId],
          weeklyActivity: bumpWeeklyActivity(s.weeklyActivity, today),
          streakDays: streak.streakDays,
          lastActiveDate: streak.lastActiveDate,
        };
      }),

    addLearningSeconds: (seconds) => {
      if (seconds <= 0) return;
      const prev = extractSnapshot(get());
      const next: AcademyProgressSnapshot = {
        ...prev,
        totalLearningSeconds: prev.totalLearningSeconds + seconds,
        updatedAt: Date.now(),
      };
      saveToLocalStorage(next);
      set({ totalLearningSeconds: next.totalLearningSeconds, updatedAt: next.updatedAt });
    },

    openTutorDrawer: (initialPrompt = null) =>
      set({ tutorOpen: true, tutorInitialPrompt: initialPrompt }),

    closeTutorDrawer: () => set({ tutorOpen: false, tutorInitialPrompt: null }),

    syncWithCloud: async () => {
      const client = getSupabaseClient();
      const user = useAuthStore.getState().user;
      if (!client || !user) {
        set({ syncState: 'local', syncError: null });
        return;
      }

      set({ syncState: 'syncing', syncError: null });
      try {
        const local = extractSnapshot(get());
        const { data: remoteRow, error: readErr } = await client
          .from('academy_user_progress')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (readErr) throw readErr;

        let merged = local;
        if (remoteRow) {
          const row = remoteRow as Record<string, unknown>;
          const remoteUpdatedMs =
            typeof row.updated_at === 'string' ? Date.parse(row.updated_at) || 0 : 0;
          merged = mergeAcademySnapshots(local, {
            teachingLanguage: row.teaching_language === 'hinglish' ? 'hinglish' : 'en',
            activeLanguageId: 'python',
            activeLessonSlug:
              typeof row.active_lesson_slug === 'string'
                ? row.active_lesson_slug
                : local.activeLessonSlug,
            completedLessonIds: Array.isArray(row.completed_lesson_ids)
              ? (row.completed_lesson_ids as string[])
              : [],
            completedExerciseIds: Array.isArray(row.completed_exercise_ids)
              ? (row.completed_exercise_ids as string[])
              : [],
            solvedPracticeIds: Array.isArray(row.solved_practice_ids)
              ? (row.solved_practice_ids as string[])
              : [],
            completedProjectIds: Array.isArray(row.completed_project_ids)
              ? (row.completed_project_ids as string[])
              : [],
            solvedDailyIds: Array.isArray(row.solved_daily_ids)
              ? (row.solved_daily_ids as string[])
              : [],
            quizScores:
              row.quiz_scores && typeof row.quiz_scores === 'object'
                ? (row.quiz_scores as Record<string, QuizScoreRecord>)
                : {},
            projectChecklists:
              row.project_checklists && typeof row.project_checklists === 'object'
                ? (row.project_checklists as Record<string, boolean[]>)
                : {},
            streakDays: typeof row.streak_days === 'number' ? row.streak_days : 0,
            lastActiveDate: typeof row.last_active_date === 'string' ? row.last_active_date : null,
            totalLearningSeconds:
              typeof row.total_learning_seconds === 'number' ? row.total_learning_seconds : 0,
            updatedAt: remoteUpdatedMs,
          });
        }

        const { error: upsertErr } = await client.from('academy_user_progress').upsert({
          user_id: user.id,
          teaching_language: merged.teachingLanguage,
          active_language_id: 'python',
          active_lesson_slug: merged.activeLessonSlug,
          completed_lesson_ids: merged.completedLessonIds,
          completed_exercise_ids: merged.completedExerciseIds,
          solved_practice_ids: merged.solvedPracticeIds,
          completed_project_ids: merged.completedProjectIds,
          solved_daily_ids: merged.solvedDailyIds,
          quiz_scores: merged.quizScores,
          project_checklists: merged.projectChecklists,
          streak_days: merged.streakDays,
          last_active_date: merged.lastActiveDate,
          total_learning_seconds: merged.totalLearningSeconds,
          updated_at: new Date(Math.max(merged.updatedAt, Date.now())).toISOString(),
        });

        if (upsertErr) throw upsertErr;

        if (merged.unlockedAchievementIds.length > 0) {
          await client.from('academy_achievements').upsert(
            merged.unlockedAchievementIds.map((achievement_id) => ({
              user_id: user.id,
              achievement_id,
            })),
            { onConflict: 'user_id,achievement_id', ignoreDuplicates: true }
          );
        }

        saveToLocalStorage(merged);
        set({
          ...merged,
          syncState: 'synced',
          syncError: null,
          lastSyncedAt: Date.now(),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Cloud sync unavailable.';
        set({ syncState: 'error', syncError: msg });
      }
    },

    resetProgress: () => {
      const fresh = createInitialSnapshot();
      saveToLocalStorage(fresh);
      set({ ...fresh, syncState: 'local', syncError: null });
    },
  };
});
