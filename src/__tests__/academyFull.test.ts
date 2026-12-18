// @vitest-environment node
import http from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server';
import {
  ACADEMY_ACHIEVEMENTS,
  ACADEMY_COURSES,
  ACADEMY_DAILY_CHALLENGES,
  ACADEMY_GUIDED_PROJECTS,
  ACADEMY_PRACTICE_ITEMS,
  getAllLessonsForCourse,
  getCourseById,
  getLessonBySlug,
  getTodayDailyChallenge,
  getTotalAcademyLessonsCount,
  isAcademyLanguageId,
} from '../data/academy';
import {
  buildWebPreviewDoc,
  evaluateAcademyTestCases,
  runAcademyCode,
  runJsWorkerOnce,
} from '../lib/academy/runtimeRunner';
import {
  mergeAcademySnapshots,
  useAcademyStore,
  type AcademyProgressSnapshot,
} from '../store/useAcademyStore';
import type { AcademyExerciseType, AcademyLanguageId } from '../types/academy';

const ALL_NINE_LANGUAGES: AcademyLanguageId[] = [
  'python',
  'javascript',
  'typescript',
  'html',
  'css',
  'c',
  'cpp',
  'java',
  'php',
];

describe('CodeLab Academy — 9-Language Bilingual Curriculum Integrity', () => {
  it('provides complete courses for all 9 requested languages', () => {
    expect(ACADEMY_COURSES).toHaveLength(9);
    expect(ACADEMY_COURSES.map((c) => c.id)).toEqual(ALL_NINE_LANGUAGES);
    for (const id of ALL_NINE_LANGUAGES) {
      expect(isAcademyLanguageId(id)).toBe(true);
      const course = getCourseById(id);
      expect(course.title.length).toBeGreaterThan(2);
      expect(course.shortDescription.en.length).toBeGreaterThan(20);
      expect(course.shortDescription.hinglish.length).toBeGreaterThan(20);
      expect(course.tagline.en.length).toBeGreaterThan(10);
      expect(course.tagline.hinglish.length).toBeGreaterThan(10);
      expect(course.modules.length).toBeGreaterThanOrEqual(2);
    }
    expect(isAcademyLanguageId('ruby')).toBe(false);
    expect(getTotalAcademyLessonsCount()).toBeGreaterThanOrEqual(25);
  });

  it('verifies every lesson contains all 16 pedagogical sections in English and Hinglish', () => {
    for (const course of ACADEMY_COURSES) {
      const lessons = getAllLessonsForCourse(course.id);
      expect(lessons.length).toBeGreaterThanOrEqual(2);

      lessons.forEach((lesson, idx) => {
        expect(lesson.languageId).toBe(course.id);
        expect(lesson.intro.en.length).toBeGreaterThan(10);
        expect(lesson.intro.hinglish.length).toBeGreaterThan(10);
        expect(lesson.objectives.length).toBeGreaterThanOrEqual(2);
        for (const obj of lesson.objectives) {
          expect(obj.en.length).toBeGreaterThan(4);
          expect(obj.hinglish.length).toBeGreaterThan(4);
        }
        expect(lesson.explanation.en.length).toBeGreaterThan(20);
        expect(lesson.explanation.hinglish.length).toBeGreaterThan(20);
        expect(lesson.analogy.en.length).toBeGreaterThan(10);
        expect(lesson.analogy.hinglish.length).toBeGreaterThan(10);
        expect(lesson.visualConcept.title.length).toBeGreaterThan(2);
        expect(lesson.visualConcept.nodes.length).toBeGreaterThanOrEqual(2);
        expect(lesson.syntaxDemo.code.length).toBeGreaterThan(3);
        expect(lesson.workingExample.code.length).toBeGreaterThan(5);
        expect(lesson.lineByLine.length).toBeGreaterThanOrEqual(2);
        expect(lesson.exercise.starterCode.length).toBeGreaterThan(2);
        expect(lesson.exercise.solutionCode.length).toBeGreaterThan(2);
        expect(lesson.exercise.hints.length).toBeGreaterThanOrEqual(1);
        expect(lesson.exercise.hints[0].en.length).toBeGreaterThan(4);
        expect(lesson.exercise.hints[0].hinglish.length).toBeGreaterThan(4);
        expect(lesson.exercise.testCases.length).toBeGreaterThanOrEqual(1);
        expect(lesson.commonMistakes.length).toBeGreaterThanOrEqual(1);
        expect(lesson.quiz.length).toBeGreaterThanOrEqual(3);
        for (const q of lesson.quiz) {
          expect(q.options.length).toBeGreaterThanOrEqual(2);
          expect(q.correctIndex).toBeGreaterThanOrEqual(0);
          expect(q.correctIndex).toBeLessThan(q.options.length);
        }
        expect(lesson.summary.en.length).toBeGreaterThan(10);
        expect(lesson.summary.hinglish.length).toBeGreaterThan(10);

        if (idx < lessons.length - 1) {
          expect(lesson.nextLessonSlug).toBe(lessons[idx + 1].slug);
          expect(getLessonBySlug(course.id, lesson.nextLessonSlug)?.id).toBe(
            lessons[idx + 1].id
          );
        }
      });
    }
  });

  it('covers all 9 languages and all 5 exercise formats in Practice Arena plus 27 Guided Projects', () => {
    const requiredTypes: AcademyExerciseType[] = [
      'mcq',
      'predict-output',
      'find-error',
      'debug',
      'write-code',
    ];
    for (const lang of ALL_NINE_LANGUAGES) {
      expect(ACADEMY_PRACTICE_ITEMS.some((p) => p.languageId === lang)).toBe(true);
      const langProjects = ACADEMY_GUIDED_PROJECTS.filter((p) => p.languageId === lang);
      expect(langProjects).toHaveLength(3);
      for (const proj of langProjects) {
        expect(proj.starterFiles.length).toBeGreaterThanOrEqual(1);
        expect(proj.steps.length).toBeGreaterThanOrEqual(2);
        expect(proj.steps[0].en.length).toBeGreaterThan(4);
        expect(proj.steps[0].hinglish.length).toBeGreaterThan(4);
      }
    }
    for (const type of requiredTypes) {
      expect(ACADEMY_PRACTICE_ITEMS.some((p) => p.type === type)).toBe(true);
    }

    expect(ACADEMY_GUIDED_PROJECTS).toHaveLength(27);
    expect(ACADEMY_DAILY_CHALLENGES.length).toBeGreaterThanOrEqual(3);
    expect(ACADEMY_ACHIEVEMENTS.length).toBeGreaterThanOrEqual(5);
    expect(getTodayDailyChallenge().id).toBeTruthy();
  });
});

describe('CodeLab Academy — Store State, Achievements & Cloud Conflict Merge', () => {
  beforeEach(() => {
    useAcademyStore.getState().resetProgress();
  });

  it('persists bilingual preference, tracks lessons/quizzes/projects, and unlocks achievements', () => {
    const store = useAcademyStore.getState();
    store.setTeachingLanguage('hinglish');
    expect(useAcademyStore.getState().teachingLanguage).toBe('hinglish');

    store.markLessonComplete('py-1-intro');
    store.markExerciseComplete('py-1-intro-ex');
    store.markExerciseComplete('py-2-vars-ex');
    store.recordQuizScore('py-1-intro', 3, 3);
    store.recordPracticeAttempt('prac-py-mcq-1', true);
    store.toggleProjectStep('proj-py-1', 0, 4);
    store.markProjectComplete('proj-py-1');
    store.markDailyChallengeSolved('daily-py-sum');

    const updated = useAcademyStore.getState();
    expect(updated.completedLessonIds).toContain('py-1-intro');
    expect(updated.completedExerciseIds).toContain('py-1-intro-ex');
    expect(updated.quizScores['py-1-intro'].score).toBe(3);
    expect(updated.solvedPracticeIds).toContain('prac-py-mcq-1');
    expect(updated.projectChecklists['proj-py-1']?.[0]).toBe(true);
    expect(updated.completedProjectIds).toContain('proj-py-1');
    expect(updated.solvedDailyIds).toContain('daily-py-sum');
    expect(updated.streakDays).toBeGreaterThanOrEqual(1);
    expect(updated.unlockedAchievementIds).toContain('first-lesson');
    expect(updated.unlockedAchievementIds).toContain('practice-solver');
    expect(updated.unlockedAchievementIds).toContain('project-builder');
    expect(updated.unlockedAchievementIds).toContain('quiz-ace');
    expect(updated.unlockedAchievementIds).toContain('daily-streak');
  });

  it('merges local and remote snapshots monotonically without overwriting progress', () => {
    const base: AcademyProgressSnapshot = {
      teachingLanguage: 'en',
      activeLanguageId: 'python',
      activeLessonSlug: 'what-is-python-and-print',
      completedLessonIds: ['py-1-intro'],
      completedExerciseIds: [],
      solvedPracticeIds: ['prac-py-mcq-1'],
      practiceAttempts: { 'prac-py-mcq-1': 1 },
      completedProjectIds: [],
      projectChecklists: { 'proj-py-1': [true, false, false, false] },
      solvedDailyIds: [],
      quizScores: { 'py-1-intro': { score: 2, total: 3, updatedAt: 1000 } },
      streakDays: 2,
      lastActiveDate: '2026-12-16',
      totalLearningSeconds: 120,
      unlockedAchievementIds: ['first-lesson'],
      updatedAt: 1000,
    };

    const remote: AcademyProgressSnapshot = {
      ...base,
      teachingLanguage: 'hinglish',
      activeLanguageId: 'javascript',
      activeLessonSlug: 'what-is-javascript-and-console',
      completedLessonIds: ['js-1-intro'],
      completedExerciseIds: ['js-1-intro-ex'],
      solvedPracticeIds: ['prac-js-pred-1'],
      practiceAttempts: { 'prac-py-mcq-1': 3, 'prac-js-pred-1': 2 },
      completedProjectIds: ['proj-js-1'],
      projectChecklists: { 'proj-py-1': [false, true, false, false] },
      solvedDailyIds: ['daily-js-filter'],
      quizScores: { 'py-1-intro': { score: 3, total: 3, updatedAt: 2000 } },
      streakDays: 4,
      lastActiveDate: '2026-12-17',
      totalLearningSeconds: 340,
      unlockedAchievementIds: ['project-builder'],
      updatedAt: 2000,
    };

    const merged = mergeAcademySnapshots(base, remote);
    expect(merged.teachingLanguage).toBe('hinglish');
    expect(merged.activeLanguageId).toBe('javascript');
    expect(merged.completedLessonIds).toEqual(expect.arrayContaining(['py-1-intro', 'js-1-intro']));
    expect(merged.completedExerciseIds).toContain('js-1-intro-ex');
    expect(merged.solvedPracticeIds).toEqual(
      expect.arrayContaining(['prac-py-mcq-1', 'prac-js-pred-1'])
    );
    expect(merged.practiceAttempts['prac-py-mcq-1']).toBe(3);
    expect(merged.projectChecklists['proj-py-1']).toEqual([true, true, false, false]);
    expect(merged.quizScores['py-1-intro'].score).toBe(3);
    expect(merged.streakDays).toBe(4);
    expect(merged.totalLearningSeconds).toBe(340);
    expect(merged.unlockedAchievementIds).toEqual(
      expect.arrayContaining(['first-lesson', 'project-builder'])
    );
  });
});

describe('CodeLab Academy — Runtime Runner & Honest Sandbox Degradation', () => {
  it('builds valid sandboxed HTML and CSS preview documents', () => {
    const htmlPreview = buildWebPreviewDoc(
      'html',
      '<!DOCTYPE html><html><body><h1>Hello Academy</h1></body></html>',
      'index.html'
    );
    expect(htmlPreview.errors).toEqual([]);
    expect(htmlPreview.srcDoc).toContain('Hello Academy');

    const cssPreview = buildWebPreviewDoc(
      'css',
      '.card { padding: 16px; border-radius: 12px; }',
      'styles.css'
    );
    expect(cssPreview.errors).toEqual([]);
    expect(cssPreview.srcDoc).toContain('padding: 16px');
  });

  it('catches TypeScript syntax errors deterministically before worker execution', async () => {
    const badTs = await runJsWorkerOnce('const x: number = ;', 'main.ts', true);
    expect(badTs.stderr.length).toBeGreaterThan(0);
    expect(badTs.stdout).toBe('');
  });

  it('reports honest unavailableReason for C/C++/Java/PHP when E2B sandbox is unconfigured', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          configured: false,
          reason: 'Set E2B_API_KEY on the server to enable compiled Linux execution.',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    ) as typeof fetch;

    try {
      const result = await runAcademyCode(
        'c',
        '#include <stdio.h>\nint main(void) { printf("Hi\\n"); return 0; }',
        'main.c'
      );
      expect(result.executed).toBe(false);
      expect(result.unavailableReason).toContain('E2B_API_KEY');
      expect(result.stdout).toBe('');

      const outcomes = evaluateAcademyTestCases(
        '#include <stdio.h>\nint main(void) { printf("Hi\\n"); return 0; }',
        result,
        [
          {
            id: 'pattern-check',
            label: 'Uses printf',
            description: 'Must call printf',
            expectedCodePattern: 'printf\\s*\\(',
          },
          {
            id: 'stdout-check',
            label: 'Prints Hi',
            description: 'Output should contain Hi',
            expectedOutputContains: ['Hi'],
          },
        ]
      );

      expect(outcomes[0].passed).toBe(true);
      expect(outcomes[0].skippedRuntime).toBe(false);
      expect(outcomes[1].passed).toBe(false);
      expect(outcomes[1].skippedRuntime).toBe(true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('CodeLab Academy — Server AI Tutor Endpoint & Existing Routes', () => {
  let server: http.Server;
  let baseUrl = '';
  let savedGeminiKey: string | undefined;
  let savedOpenAiKey: string | undefined;

  beforeAll(async () => {
    savedGeminiKey = process.env.GEMINI_API_KEY;
    savedOpenAiKey = process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    const app = await createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (savedGeminiKey !== undefined) process.env.GEMINI_API_KEY = savedGeminiKey;
    if (savedOpenAiKey !== undefined) process.env.OPENAI_API_KEY = savedOpenAiKey;
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('rejects invalid /api/academy/tutor payloads with HTTP 400', async () => {
    const res = await fetch(`${baseUrl}/api/academy/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'invalid-action', prompt: '' }),
    });
    expect(res.status).toBe(400);
  });

  it('returns honest HTTP 503 for /api/academy/tutor when AI keys are unconfigured', async () => {
    const res = await fetch(`${baseUrl}/api/academy/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'explain-concept',
        languageId: 'python',
        teachingLanguage: 'hinglish',
        prompt: 'Variables kya hote hain?',
      }),
    });
    expect(res.status).toBe(503);
    const json = (await res.json()) as { error?: string };
    expect(json.error).toContain('GEMINI_API_KEY');
  });

  it('keeps /api/health and /api/sandbox/status functioning cleanly', async () => {
    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);
    const sbx = await fetch(`${baseUrl}/api/sandbox/status`);
    expect(sbx.status).toBe(200);
  });
});
