import { describe, expect, it } from 'vitest';
import {
  ACADEMY_ACHIEVEMENTS,
  ACADEMY_COURSES,
  ACADEMY_DAILY_CHALLENGES,
  ACADEMY_GUIDED_PROJECTS,
  ACADEMY_PRACTICE_ITEMS,
  PYTHON_COURSE,
  getAllPythonChapters,
  getChapterBySlug,
  getTodayDailyChallenge,
  isAcademyLanguageId,
} from '../data/academy';
import {
  analyzePythonCode,
  generateProjectTree,
  generatePythonDocstrings,
  parsePythonTraceback,
  parseRequirementsTxt,
} from '../lib/pythonQuality';
import { PYTHON_STARTER_TEMPLATES, PROJECT_TEMPLATES } from '../lib/templates';
import { mergeAcademySnapshots, useAcademyStore } from '../store/useAcademyStore';

describe('CodeLab AI Python-Only 40-Chapter Academy', () => {
  it('exposes strictly Python as the single Academy course', () => {
    expect(ACADEMY_COURSES).toHaveLength(1);
    expect(ACADEMY_COURSES[0].id).toBe('python');
    expect(isAcademyLanguageId('python')).toBe(true);
    expect(isAcademyLanguageId('javascript')).toBe(false);
    expect(isAcademyLanguageId('php')).toBe(false);
  });

  it('contains exactly 40 chapters ordered across 5 stages with EN + Hindi content', () => {
    expect(PYTHON_COURSE.modules).toHaveLength(5);
    const chapters = getAllPythonChapters();
    expect(chapters).toHaveLength(40);

    chapters.forEach((ch, idx) => {
      expect(ch.chapterNumber).toBe(idx + 1);
      expect(ch.languageId).toBe('python');
      expect(ch.intro.en.length).toBeGreaterThan(10);
      expect(ch.intro.hinglish.length).toBeGreaterThan(5);
      expect(ch.explanation.en.length).toBeGreaterThan(10);
      expect(ch.explanation.hinglish.length).toBeGreaterThan(5);
      expect(ch.exercise.starterCode.length).toBeGreaterThan(5);
      expect(ch.exercise.solutionCode.length).toBeGreaterThan(5);
      expect(ch.quiz.length).toBe(3);
      expect(ch.assessmentPrompt.en.length).toBeGreaterThan(5);
      if (idx < chapters.length - 1) {
        expect(ch.nextLessonSlug).toBe(chapters[idx + 1].slug);
      } else {
        expect(ch.nextLessonSlug).toBeNull();
      }
    });

    expect(getChapterBySlug('type-hints-and-typing')?.chapterNumber).toBe(25);
    expect(getChapterBySlug('project-capstone-task-app')?.chapterNumber).toBe(40);
  });

  it('includes all 5 practice types, daily challenges, achievements, and guided Python projects', () => {
    const types = new Set(ACADEMY_PRACTICE_ITEMS.map((p) => p.type));
    expect(types.has('mcq')).toBe(true);
    expect(types.has('predict-output')).toBe(true);
    expect(types.has('find-error')).toBe(true);
    expect(types.has('debug')).toBe(true);
    expect(types.has('write-code')).toBe(true);
    expect(ACADEMY_PRACTICE_ITEMS.every((p) => p.languageId === 'python')).toBe(true);
    expect(ACADEMY_DAILY_CHALLENGES.length).toBeGreaterThanOrEqual(4);
    expect(getTodayDailyChallenge().languageId).toBe('python');
    expect(ACADEMY_GUIDED_PROJECTS.length).toBeGreaterThanOrEqual(6);
    expect(ACADEMY_GUIDED_PROJECTS.every((p) => p.languageId === 'python')).toBe(true);
    expect(ACADEMY_ACHIEVEMENTS.length).toBeGreaterThanOrEqual(6);
  });

  it('keeps legacy PROJECT_TEMPLATES intact while exporting PYTHON_STARTER_TEMPLATES', () => {
    expect(PROJECT_TEMPLATES).toHaveLength(15);
    expect(PYTHON_STARTER_TEMPLATES.length).toBeGreaterThanOrEqual(6);
    expect(PYTHON_STARTER_TEMPLATES.every((t) => t.runtimeMode === 'python')).toBe(true);
  });

  it('supports sequential unlocking and revision mode in useAcademyStore', () => {
    useAcademyStore.getState().resetProgress();
    const ch1 = getAllPythonChapters()[0];
    expect(useAcademyStore.getState().isChapterUnlocked(1)).toBe(true);
    expect(useAcademyStore.getState().isChapterUnlocked(2)).toBe(false);

    useAcademyStore.getState().setRevisionMode(true);
    expect(useAcademyStore.getState().isChapterUnlocked(2)).toBe(true);

    useAcademyStore.getState().setRevisionMode(false);
    expect(useAcademyStore.getState().isChapterUnlocked(2)).toBe(false);

    useAcademyStore.getState().markLessonComplete(ch1.id);
    expect(useAcademyStore.getState().isChapterUnlocked(2)).toBe(true);
    expect(useAcademyStore.getState().streakDays).toBeGreaterThanOrEqual(1);
    expect(useAcademyStore.getState().unlockedAchievementIds).toContain('first-lesson');
  });

  it('merges Academy snapshots non-destructively', () => {
    useAcademyStore.getState().resetProgress();
    const local = {
      teachingLanguage: 'en' as const,
      activeLanguageId: 'python' as const,
      activeLessonSlug: 'what-is-python-and-print',
      revisionMode: false,
      dailyTargetMinutes: 30,
      dailyLessonsGoal: 1,
      weeklyActivity: { '2026-12-18': 1 },
      completedLessonIds: ['python:ch1'],
      completedExerciseIds: [],
      solvedPracticeIds: [],
      practiceAttempts: { p1: 2 },
      completedProjectIds: [],
      projectChecklists: {},
      solvedDailyIds: [],
      quizScores: { 'python:ch1': { score: 2, total: 3, updatedAt: 10 } },
      submissions: [],
      reminderPrefs: {
        enabled: false,
        timeLocal: '19:00',
        days: ['Mon'],
        pushOptIn: false,
        lastRemindedDate: null,
      },
      streakDays: 2,
      lastActiveDate: '2026-12-18',
      totalLearningSeconds: 120,
      unlockedAchievementIds: ['first-lesson'],
      updatedAt: 100,
    };
    const merged = mergeAcademySnapshots(local, {
      teachingLanguage: 'hinglish',
      completedLessonIds: ['python:ch2'],
      practiceAttempts: { p1: 5, p2: 1 },
      weeklyActivity: { '2026-12-19': 2 },
      streakDays: 4,
      updatedAt: 200,
    });
    expect(merged.teachingLanguage).toBe('hinglish');
    expect(merged.completedLessonIds).toContain('python:ch1');
    expect(merged.completedLessonIds).toContain('python:ch2');
    expect(merged.practiceAttempts.p1).toBe(5);
    expect(merged.practiceAttempts.p2).toBe(1);
    expect(merged.weeklyActivity['2026-12-19']).toBe(2);
    expect(merged.streakDays).toBe(4);
  });
});

describe('Python Quality, Security & Developer Utility Engine', () => {
  it('flags eval, SQL injection f-strings, bare except, and hardcoded secrets', () => {
    const sample = [
      'import os',
      'api_key = "sk-1234567890abcdefghijklmnop"',
      'def run(name):',
      '    eval("1+1")',
      '    cur.execute(f"SELECT * FROM users WHERE name = \'{name}\'")',
      '    try:',
      '        pass',
      '    except:',
      '        pass',
    ].join('\n');
    const report = analyzePythonCode(sample);
    expect(report.summary.errors).toBeGreaterThanOrEqual(3);
    expect(report.secretHits.length).toBeGreaterThanOrEqual(1);
    expect(report.issues.some((i) => i.rule === 'E722')).toBe(true);
    expect(report.issues.some((i) => i.rule === 'S307')).toBe(true);
    expect(report.issues.some((i) => i.rule === 'S608')).toBe(true);
    expect(report.issues.some((i) => i.rule === 'ANN201')).toBe(true);
  });

  it('parses Python tracebacks accurately', () => {
    const tb = 'Traceback (most recent call last):\n  File "app.py", line 7, in bill\nKeyError: \'discount\'';
    const parsed = parsePythonTraceback(tb);
    expect(parsed.exceptionType).toBe('KeyError');
    expect(parsed.lineNumber).toBe(7);
    expect(parsed.functionName).toBe('bill');
    expect(parsed.suggestedFixes.length).toBeGreaterThan(0);
  });

  it('parses requirements.txt, generates docstrings, and renders project trees', () => {
    const reqs = parseRequirementsTxt('fastapi>=0.115.0\nuvicorn==0.30.6\n# comment');
    expect(reqs).toHaveLength(2);
    expect(reqs[0].pinned).toBe(false);
    expect(reqs[1].pinned).toBe(true);

    const docs = generatePythonDocstrings('def add(a: int, b: int) -> int:\n    return a + b');
    expect(docs).toContain('Args:');
    expect(docs).toContain('Returns:');

    const tree = generateProjectTree(['src/main.py', 'src/repo.py', 'README.md']);
    expect(tree).toContain('src/');
    expect(tree).toContain('main.py');
    expect(tree).toContain('README.md');
  });
});
