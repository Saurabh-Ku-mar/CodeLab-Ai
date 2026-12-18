import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  Languages,
  Lightbulb,
  ListChecks,
  Menu,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getAllLessonsForCourse,
  getCourseById,
  getLessonBySlug,
} from '../../data/academy';
import { useAcademyStore } from '../../store/useAcademyStore';
import type { AcademyLanguageId } from '../../types/academy';
import { FileTypeBadge } from '../FileTypeBadge';
import { AcademyTutorDrawer } from './AcademyTutorDrawer';
import { EmbeddedLearningEditor } from './EmbeddedLearningEditor';

interface CourseLessonViewProps {
  languageId: AcademyLanguageId;
  lessonSlug?: string | null;
  onSelectLesson: (languageId: AcademyLanguageId, slug: string) => void;
  onBackToAcademy: () => void;
}

export const CourseLessonView: React.FC<CourseLessonViewProps> = ({
  languageId,
  lessonSlug,
  onSelectLesson,
  onBackToAcademy,
}) => {
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const setTeachingLanguage = useAcademyStore((s) => s.setTeachingLanguage);
  const completedLessonIds = useAcademyStore((s) => s.completedLessonIds);
  const completedExerciseIds = useAcademyStore((s) => s.completedExerciseIds);
  const quizScores = useAcademyStore((s) => s.quizScores);
  const markLessonComplete = useAcademyStore((s) => s.markLessonComplete);
  const markExerciseComplete = useAcademyStore((s) => s.markExerciseComplete);
  const recordQuizScore = useAcademyStore((s) => s.recordQuizScore);
  const addLearningSeconds = useAcademyStore((s) => s.addLearningSeconds);
  const openTutorDrawer = useAcademyStore((s) => s.openTutorDrawer);

  const course = getCourseById(languageId);
  const allLessons = getAllLessonsForCourse(languageId);
  const lesson = getLessonBySlug(languageId, lessonSlug) ?? allLessons[0];

  const [syllabusOpen, setSyllabusOpen] = useState(false);
  const [hintsRevealed, setHintsRevealed] = useState(0);
  const [solutionRevealed, setSolutionRevealed] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [tutorCodeContext, setTutorCodeContext] = useState('');
  const [tutorErrorContext, setTutorErrorContext] = useState('');

  // Track active learning time cleanly while studying a lesson
  useEffect(() => {
    const interval = setInterval(() => {
      addLearningSeconds(15);
    }, 15_000);
    return () => clearInterval(interval);
  }, [addLearningSeconds]);

  // Reset per-lesson transient UI state on lesson switch
  useEffect(() => {
    if (!lesson) return;
    setHintsRevealed(0);
    setSolutionRevealed(false);
    setSelectedAnswers({});
    setQuizSubmitted(false);
    setTutorCodeContext(lesson.exercise.starterCode);
    setTutorErrorContext('');
    setSyllabusOpen(false);
  }, [lesson]);

  if (!lesson) {
    return (
      <div className="mx-auto max-w-4xl p-6 text-sm text-slate-500">
        Lesson not found.
      </div>
    );
  }

  const isCompleted = completedLessonIds.includes(lesson.id);
  const isExerciseDone = completedExerciseIds.includes(lesson.exercise.id);
  const savedQuiz = quizScores[lesson.id];

  const quizCorrectCount = lesson.quiz.filter(
    (q) => selectedAnswers[q.id] === q.correctIndex
  ).length;

  const handleSubmitQuiz = () => {
    setQuizSubmitted(true);
    recordQuizScore(lesson.id, quizCorrectCount, lesson.quiz.length);
  };

  const handleCompleteAndNext = () => {
    markLessonComplete(lesson.id);
    if (lesson.nextLessonSlug) {
      onSelectLesson(languageId, lesson.nextLessonSlug);
    }
  };

  const syllabusContent = (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBackToAcademy}
        className="flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>All 9 Courses</span>
      </button>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#1E2D45] dark:bg-[#101D30]">
        <div className="flex items-center gap-2">
          <FileTypeBadge language={course.id} />
          <h2 className="text-sm font-bold text-slate-900 dark:text-[#F1F5F9]">
            {course.title}
          </h2>
        </div>
        <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B6C8]">
          {allLessons.filter((l) => completedLessonIds.includes(l.id)).length}/{allLessons.length}{' '}
          lessons complete
        </p>
      </div>

      <nav aria-label="Course syllabus" className="space-y-3">
        {course.modules.map((mod) => (
          <div key={mod.id} className="space-y-1">
            <div className="px-2 text-[11px] font-semibold text-slate-500 dark:text-[#718096]">
              {mod.title}
            </div>
            {mod.lessons.map((item) => {
              const active = item.id === lesson.id;
              const done = completedLessonIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectLesson(languageId, item.slug)}
                  className={`flex min-h-[40px] w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'bg-cyan-500/15 font-semibold text-cyan-700 dark:text-cyan-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
                  }`}
                >
                  <CheckCircle2
                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                      done ? 'text-emerald-500' : 'text-slate-400 dark:text-slate-600'
                    }`}
                  />
                  <span className="leading-snug">
                    {item.order}. {item.title}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 lg:flex-row lg:px-6">
      {/* Desktop Sticky Syllabus */}
      <aside className="hidden w-72 shrink-0 lg:block">
        <div className="sticky top-4 max-h-[calc(100vh-5rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          {syllabusContent}
        </div>
      </aside>

      {/* Mobile Syllabus Drawer Toggle */}
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setSyllabusOpen((o) => !o)}
          className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#F1F5F9]"
        >
          {syllabusOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          <span>Course Syllabus ({lesson.order}/{allLessons.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTeachingLanguage(teachingLanguage === 'en' ? 'hinglish' : 'en')}
          className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-700 dark:text-cyan-300"
        >
          <Languages className="h-3.5 w-3.5" />
          <span>{teachingLanguage === 'hinglish' ? 'Hinglish' : 'English'}</span>
        </button>
      </div>

      {syllabusOpen && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 lg:hidden dark:border-[#1E2D45] dark:bg-[#091426]">
          {syllabusContent}
        </div>
      )}

      {/* Main 16-Section Lesson Column */}
      <article className="min-w-0 flex-1 space-y-6 pb-12">
        {/* 1. Lesson Header, Estimated Time & EN/Hinglish Switcher */}
        <header className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#A8B6C8]">
              <span>{lesson.moduleTitle}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-cyan-500" />
                {lesson.estimatedMinutes} min
              </span>
              <span>·</span>
              <span>{lesson.difficulty}</span>
              {isCompleted && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-[#1E2D45] dark:bg-[#050B16]">
                <button
                  type="button"
                  onClick={() => setTeachingLanguage('en')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                    teachingLanguage === 'en'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-600 dark:text-[#A8B6C8]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setTeachingLanguage('hinglish')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                    teachingLanguage === 'hinglish'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-600 dark:text-[#A8B6C8]'
                  }`}
                >
                  Hinglish
                </button>
              </div>

              <button
                type="button"
                onClick={() => openTutorDrawer()}
                className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI Tutor</span>
              </button>
            </div>
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900 md:text-3xl dark:text-[#F1F5F9]">
            {lesson.title}
          </h1>

          {/* 2. Simple Intro: What will I learn? */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#101D30]">
            <h2 className="text-xs font-bold tracking-wide text-cyan-600 dark:text-cyan-400">
              What will I learn?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-[#F1F5F9]">
              {lesson.intro[teachingLanguage]}
            </p>
          </div>

          {/* 3. Learning Objectives */}
          <div className="mt-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-[#F1F5F9]">
              <ListChecks className="h-4 w-4 text-cyan-500" />
              <span>Learning Objectives</span>
            </h2>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-[#A8B6C8]">
              {lesson.objectives.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" />
                  <span>{obj[teachingLanguage]}</span>
                </li>
              ))}
            </ul>
          </div>
        </header>

        {/* 4. Plain Explanation + 5. Real-World Analogy */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
              <BookOpen className="h-4 w-4 text-cyan-500" />
              <span>Concept Explained Clearly</span>
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-[#A8B6C8]">
              {lesson.explanation[teachingLanguage]}
            </p>
          </div>

          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-700 dark:text-cyan-300">
              <Lightbulb className="h-4 w-4" />
              <span>Real-World Analogy</span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-[#F1F5F9]">
              {lesson.analogy[teachingLanguage]}
            </p>
          </div>
        </section>

        {/* 6. Visual Diagram / Concept Block */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
            Visual Mental Model · {lesson.visualConcept.title}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#A8B6C8]">
            {lesson.visualConcept.caption[teachingLanguage]}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {lesson.visualConcept.nodes.map((node, i) => (
              <div
                key={i}
                className={`rounded-xl border p-3.5 ${
                  node.highlight
                    ? 'border-cyan-500/60 bg-cyan-500/10'
                    : 'border-slate-200 bg-slate-50 dark:border-[#1E2D45] dark:bg-[#101D30]'
                }`}
              >
                <div className="text-[11px] font-semibold text-cyan-600 dark:text-cyan-400">
                  {node.label}
                </div>
                {node.value && (
                  <div className="mt-1 font-mono text-xs font-bold text-slate-900 dark:text-[#F1F5F9]">
                    {node.value}
                  </div>
                )}
                {node.detail && (
                  <div className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
                    {node.detail}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 7. Syntax Demonstration */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
            Syntax Blueprint · {lesson.syntaxDemo.label}
          </h2>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-cyan-200 dark:border-[#1E2D45]">
            {lesson.syntaxDemo.code}
          </pre>
          <p className="mt-2.5 text-xs text-slate-600 dark:text-[#A8B6C8]">
            {lesson.syntaxDemo.notes[teachingLanguage]}
          </p>
        </section>

        {/* 8. Working Editable & Runnable Code Example + 9. Line-by-Line Breakdown */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
              Interactive Example — Edit & Run Live
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#A8B6C8]">
              Expected result: <span className="font-mono">{lesson.workingExample.expectedOutput.replace(/\n/g, ' | ')}</span>
            </p>
          </div>

          <EmbeddedLearningEditor
            languageId={languageId}
            fileName={lesson.workingExample.fileName}
            initialCode={lesson.workingExample.code}
            initialStdin={lesson.workingExample.stdin}
            title="Live Example"
            onAskTutorWithError={(code, err) => {
              setTutorCodeContext(code);
              setTutorErrorContext(err);
              openTutorDrawer(`Explain this error in ${lesson.workingExample.fileName}: ${err}`);
            }}
          />

          <div className="pt-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#F1F5F9]">
              Line-by-Line Code Breakdown
            </h3>
            <div className="mt-2.5 space-y-2">
              {lesson.lineByLine.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#1E2D45] dark:bg-[#101D30]"
                >
                  <code className="block font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                    {item.line}
                  </code>
                  <p className="mt-1 text-xs text-slate-700 dark:text-[#A8B6C8]">
                    {item[teachingLanguage]}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 10-12. Guided Exercise + Progressive Hints + Hidden-Until-Requested Solution */}
        <section className="space-y-4 rounded-2xl border border-cyan-500/35 bg-white p-6 dark:bg-[#091426]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
                Your Turn: {lesson.exercise.title}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-[#A8B6C8]">
                {lesson.exercise.prompt[teachingLanguage]}
              </p>
            </div>
            {isExerciseDone && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-500">
                <CheckCircle2 className="h-4 w-4" /> Exercise Passed
              </span>
            )}
          </div>

          <EmbeddedLearningEditor
            languageId={languageId}
            fileName={lesson.exercise.entryFileName}
            initialCode={lesson.exercise.starterCode}
            testCases={lesson.exercise.testCases}
            title="Practice Exercise"
            onCodeChange={(next) => setTutorCodeContext(next)}
            onTestsPassed={() => markExerciseComplete(lesson.exercise.id)}
            onAskTutorWithError={(code, err) => {
              setTutorCodeContext(code);
              setTutorErrorContext(err);
              openTutorDrawer(`Help me fix this error without giving away the answer: ${err}`);
            }}
          />

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {hintsRevealed < lesson.exercise.hints.length && (
              <button
                type="button"
                onClick={() => setHintsRevealed((h) => h + 1)}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]"
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  Show Hint ({hintsRevealed}/{lesson.exercise.hints.length})
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSolutionRevealed((r) => !r)}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]"
            >
              {solutionRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{solutionRevealed ? 'Hide Solution' : 'Reveal Solution'}</span>
            </button>

            <button
              type="button"
              onClick={() => markExerciseComplete(lesson.exercise.id)}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Mark Exercise Practiced</span>
            </button>
          </div>

          {hintsRevealed > 0 && (
            <div className="space-y-2">
              {lesson.exercise.hints.slice(0, hintsRevealed).map((hint, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200"
                >
                  <strong>Hint {i + 1}: </strong>
                  {hint[teachingLanguage]}
                </div>
              ))}
            </div>
          )}

          {solutionRevealed && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#101D30]">
              <div className="text-xs font-bold text-slate-900 dark:text-[#F1F5F9]">
                Reference Solution
              </div>
              <pre className="overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
                {lesson.exercise.solutionCode}
              </pre>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                <strong className="text-slate-900 dark:text-[#F1F5F9]">Why it works: </strong>
                {lesson.exercise.solutionExplanation[teachingLanguage]}
              </p>
            </div>
          )}
        </section>

        {/* 13. Common Mistakes & Error Guide */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            <span>Common Beginner Mistakes & How to Fix Them</span>
          </h2>
          <div className="mt-4 space-y-4">
            {lesson.commonMistakes.map((m, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#101D30]"
              >
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F1F5F9]">{m.title}</h3>
                <p className="mt-1 font-mono text-xs text-rose-500 dark:text-rose-400">
                  {m.errorMessage}
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-[11px] font-semibold text-rose-500">Wrong</div>
                    <pre className="overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-xs text-rose-300">
                      {m.wrongCode}
                    </pre>
                  </div>
                  <div>
                    <div className="mb-1 text-[11px] font-semibold text-emerald-500">Fixed</div>
                    <pre className="overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-xs text-emerald-300">
                      {m.fixCode}
                    </pre>
                  </div>
                </div>
                <p className="mt-2.5 text-xs text-slate-600 dark:text-[#A8B6C8]">
                  {m.explanation[teachingLanguage]}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 14. Mini Quiz */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
              <HelpCircle className="h-4 w-4 text-cyan-500" />
              <span>Quick Check Quiz ({lesson.quiz.length} Questions)</span>
            </h2>
            {savedQuiz && (
              <span className="font-mono text-xs font-semibold tabular-nums text-emerald-500">
                Best Score: {savedQuiz.score}/{savedQuiz.total}
              </span>
            )}
          </div>

          <div className="space-y-4">
            {lesson.quiz.map((q, qIdx) => {
              const picked = selectedAnswers[q.id];
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#101D30]"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {qIdx + 1}. {q.question[teachingLanguage]}
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => {
                      const isPicked = picked === oIdx;
                      const isCorrect = oIdx === q.correctIndex;
                      let btnStyle =
                        'border-slate-200 bg-white text-slate-700 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#F1F5F9]';
                      if (quizSubmitted) {
                        if (isCorrect) {
                          btnStyle =
                            'border-emerald-500 bg-emerald-500/15 font-semibold text-emerald-700 dark:text-emerald-300';
                        } else if (isPicked) {
                          btnStyle =
                            'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300';
                        }
                      } else if (isPicked) {
                        btnStyle =
                          'border-cyan-500 bg-cyan-500/15 font-semibold text-cyan-800 dark:text-cyan-200';
                      }

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() =>
                            setSelectedAnswers((prev) => ({ ...prev, [q.id]: oIdx }))
                          }
                          className={`min-h-[40px] rounded-lg border px-3 py-2 text-left text-xs transition-colors ${btnStyle}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizSubmitted && (
                    <p className="mt-2.5 text-xs text-slate-600 dark:text-[#A8B6C8]">
                      <strong className="text-slate-900 dark:text-[#F1F5F9]">Explanation: </strong>
                      {q.explanation[teachingLanguage]}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleSubmitQuiz}
              className="flex min-h-[40px] items-center gap-2 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              <span>Check Quiz Answers</span>
            </button>
            {quizSubmitted && (
              <span className="font-mono text-sm font-bold tabular-nums text-cyan-600 dark:text-cyan-400">
                Score: {quizCorrectCount} / {lesson.quiz.length}
              </span>
            )}
          </div>
        </section>

        {/* 15. Lesson Summary & 16. Complete + Next Lesson */}
        <footer className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#F1F5F9]">
            Lesson Summary
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
            {lesson.summary[teachingLanguage]}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-[#1E2D45]">
            <button
              type="button"
              onClick={() => markLessonComplete(lesson.id)}
              className={`flex min-h-[42px] items-center gap-2 rounded-lg border px-4 text-xs font-semibold ${
                isCompleted
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 text-slate-800 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30]'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isCompleted ? 'Completed' : 'Mark Lesson Complete'}</span>
            </button>

            {lesson.nextLessonSlug ? (
              <button
                type="button"
                onClick={handleCompleteAndNext}
                className="flex min-h-[42px] items-center gap-2 rounded-lg bg-cyan-600 px-5 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                <span>Complete & Next Lesson</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  markLessonComplete(lesson.id);
                  onBackToAcademy();
                }}
                className="flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-600 px-5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Finish {course.title} Course</span>
              </button>
            )}
          </div>
        </footer>
      </article>

      <AcademyTutorDrawer
        languageId={languageId}
        lessonTitle={lesson.title}
        activeCode={tutorCodeContext}
        activeError={tutorErrorContext}
      />
    </div>
  );
};
