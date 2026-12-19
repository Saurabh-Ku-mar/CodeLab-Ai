import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  Languages,
  Lightbulb,
  Sparkles,
} from 'lucide-react';
import { getChapterBySlug, getAllPythonChapters } from '../../data/academy';
import { useAcademyStore } from '../../store/useAcademyStore';
import { AcademyTutorDrawer } from './AcademyTutorDrawer';
import { EmbeddedLearningEditor } from './EmbeddedLearningEditor';

interface CourseLessonViewProps {
  languageId: 'python';
  lessonSlug: string;
  onBack: () => void;
  onNavigateLesson: (languageId: 'python', slug: string) => void;
}

export const CourseLessonView: React.FC<CourseLessonViewProps> = ({
  lessonSlug,
  onBack,
  onNavigateLesson,
}) => {
  const lesson = getChapterBySlug(lessonSlug);
  const allChapters = getAllPythonChapters();
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const setTeachingLanguage = useAcademyStore((s) => s.setTeachingLanguage);
  const completedLessonIds = useAcademyStore((s) => s.completedLessonIds);
  const completedExerciseIds = useAcademyStore((s) => s.completedExerciseIds);
  const quizScores = useAcademyStore((s) => s.quizScores);
  const markLessonComplete = useAcademyStore((s) => s.markLessonComplete);
  const markExerciseComplete = useAcademyStore((s) => s.markExerciseComplete);
  const recordQuizScore = useAcademyStore((s) => s.recordQuizScore);
  const recordSubmission = useAcademyStore((s) => s.recordSubmission);
  const addLearningSeconds = useAcademyStore((s) => s.addLearningSeconds);
  const openTutorDrawer = useAcademyStore((s) => s.openTutorDrawer);

  const [exerciseCode, setExerciseCode] = useState(lesson?.exercise.starterCode ?? '');
  const [tutorError, setTutorError] = useState<string | undefined>(undefined);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  useEffect(() => {
    setExerciseCode(lesson?.exercise.starterCode ?? '');
    setShowHint(false);
    setShowSolution(false);
    setAnswers({});
    setQuizSubmitted(false);
    setTutorError(undefined);
  }, [lesson?.id, lesson?.exercise.starterCode]);

  useEffect(() => {
    const start = Date.now();
    return () => {
      const secs = Math.floor((Date.now() - start) / 1000);
      if (secs >= 5) addLearningSeconds(secs);
    };
  }, [lesson?.id, addLearningSeconds]);

  if (!lesson) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm text-slate-400">Chapter not found.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Python Academy
        </button>
      </div>
    );
  }

  const isHi = teachingLanguage === 'hinglish';
  const pick = (b: { en: string; hinglish: string }) => (isHi ? b.hinglish : b.en);
  const isCompleted = completedLessonIds.includes(lesson.id);
  const isExDone = completedExerciseIds.includes(lesson.exercise.id);
  const bestQuiz = quizScores[lesson.id];
  const prevChapter = allChapters.find((c) => c.chapterNumber === lesson.chapterNumber - 1);
  const nextChapter = lesson.nextLessonSlug ? getChapterBySlug(lesson.nextLessonSlug) : undefined;

  const handleSubmitQuiz = () => {
    let score = 0;
    for (const q of lesson.quiz) {
      if (answers[q.id] === q.correctIndex) score += 1;
    }
    setQuizSubmitted(true);
    recordQuizScore(lesson.id, score, lesson.quiz.length);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 pb-20 sm:p-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#A8B6C8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All 40 Chapters</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 dark:border-[#1E2D45] dark:bg-[#091426]">
            <Languages className="ml-2 mr-1 h-3.5 w-3.5 text-cyan-500" />
            <button
              type="button"
              onClick={() => setTeachingLanguage('en')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                !isHi ? 'bg-cyan-500 text-[#04101d]' : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setTeachingLanguage('hinglish')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                isHi ? 'bg-cyan-500 text-[#04101d]' : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              हिंदी
            </button>
          </div>
          <button
            type="button"
            onClick={() => openTutorDrawer()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Ask AI Tutor</span>
          </button>
        </div>
      </div>

      {/* Header */}
      <header className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-700 dark:text-cyan-300">
          <span className="font-mono font-semibold">{lesson.stage}</span>
          <span>·</span>
          <span>{lesson.difficulty}</span>
          <span>·</span>
          <span>{lesson.estimatedMinutes} min</span>
          {isCompleted && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Completed
            </span>
          )}
        </div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{lesson.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
          {pick(lesson.intro)}
        </p>
        <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3.5 dark:bg-[#101D30]">
          <div className="text-xs font-semibold text-slate-800 dark:text-[#F1F5F9]">
            {isHi ? 'इस अध्याय में आप सीखेंगे' : 'Learning Objectives'}
          </div>
          <ul className="space-y-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
            {lesson.objectives.map((obj, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-500" />
                <span>{pick(obj)}</span>
              </li>
            ))}
          </ul>
        </div>
      </header>

      {/* Concept Explanation + Visual Model */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <BookOpen className="h-4 w-4 text-cyan-500" />
          <span>{isHi ? 'सरल व्याख्या' : 'Concept Explanation'}</span>
        </div>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
          {pick(lesson.explanation)}
        </p>
        <div className="rounded-xl border border-teal-500/25 bg-teal-500/10 p-3.5 text-xs leading-relaxed text-teal-900 dark:text-teal-200">
          <strong className="font-semibold">{isHi ? 'असली जीवन का उदाहरण: ' : 'Analogy: '}</strong>
          {pick(lesson.analogy)}
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#1E2D45] dark:bg-[#050B16]">
          <div className="mb-3 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
            {lesson.visualConcept.title}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {lesson.visualConcept.nodes.map((node, i) => (
              <div
                key={i}
                className={`rounded-xl border p-3 ${
                  node.highlight
                    ? 'border-cyan-500/50 bg-cyan-500/10'
                    : 'border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426]'
                }`}
              >
                <div className="text-[11px] font-semibold text-slate-500 dark:text-[#A8B6C8]">
                  {node.label}
                </div>
                {node.value && (
                  <div className="mt-1 font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {node.value}
                  </div>
                )}
                {node.detail && (
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {node.detail}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Syntax & Live Example */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          {lesson.syntaxDemo.label}
        </h2>
        <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200">
          {lesson.syntaxDemo.code}
        </pre>
        <p className="text-xs text-slate-600 dark:text-[#A8B6C8]">{pick(lesson.syntaxDemo.notes)}</p>

        <EmbeddedLearningEditor
          languageId="python"
          fileName={lesson.workingExample.fileName}
          initialCode={lesson.workingExample.code}
          initialStdin={lesson.workingExample.stdin}
          title={isHi ? 'उदाहरण चलाएँ' : 'Runnable Example'}
          onAskTutorWithError={(code, err) => {
            setExerciseCode(code);
            setTutorError(err);
            openTutorDrawer(`Explain this Python error and guide me:\n${err}`);
          }}
        />

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-[#F1F5F9]">
            {isHi ? 'लाइन-दर-लाइन समझें' : 'Line-by-Line Walkthrough'}
          </div>
          {lesson.lineByLine.map((item, i) => (
            <div
              key={i}
              className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs sm:grid-cols-2 dark:border-[#1E2D45] dark:bg-[#101D30]"
            >
              <code className="font-mono text-cyan-700 dark:text-cyan-300">{item.line}</code>
              <span className="text-slate-600 dark:text-[#A8B6C8]">{isHi ? item.hinglish : item.en}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Common Mistakes */}
      <section className="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4" />
          <span>{isHi ? 'आम गलतियाँ और समाधान' : 'Common Mistake & Fix'}</span>
        </div>
        {lesson.commonMistakes.map((m, i) => (
          <div key={i} className="space-y-2 text-xs">
            <div className="font-semibold text-slate-900 dark:text-white">{m.title}</div>
            <div className="grid gap-2 sm:grid-cols-2">
              <pre className="overflow-x-auto rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 font-mono text-rose-800 dark:text-rose-200">
                {`# Wrong\n${m.wrongCode}`}
              </pre>
              <pre className="overflow-x-auto rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 font-mono text-emerald-800 dark:text-emerald-200">
                {`# Fixed\n${m.fixCode}`}
              </pre>
            </div>
            <p className="text-slate-600 dark:text-[#A8B6C8]">{pick(m.explanation)}</p>
          </div>
        ))}
      </section>

      {/* Hands-on Exercise */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {isHi ? 'अभ्यास: ' : 'Hands-On Exercise: '}
            {lesson.exercise.title}
          </h2>
          {isExDone && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Passed
            </span>
          )}
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
          {pick(lesson.exercise.prompt)}
        </p>

        <EmbeddedLearningEditor
          languageId="python"
          fileName={lesson.exercise.entryFileName}
          initialCode={lesson.exercise.starterCode}
          testCases={lesson.exercise.testCases}
          title={isHi ? 'अपना समाधान लिखें' : 'Exercise Sandbox'}
          onCodeChange={setExerciseCode}
          onTestsPassed={() => {
            markExerciseComplete(lesson.exercise.id);
            recordSubmission({
              targetId: lesson.exercise.id,
              kind: 'exercise',
              passed: true,
              code: exerciseCode,
              outputPreview: lesson.exercise.expectedOutput,
            });
          }}
          onAskTutorWithError={(code, err) => {
            setExerciseCode(code);
            setTutorError(err);
            openTutorDrawer(`Explain this Python exercise error:\n${err}`);
          }}
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-cyan-500 dark:border-[#1E2D45] dark:text-[#A8B6C8]"
          >
            <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
            <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSolution((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-cyan-500 dark:border-[#1E2D45] dark:text-[#A8B6C8]"
          >
            {showSolution ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{showSolution ? 'Hide Solution' : 'Reveal Solution'}</span>
          </button>
        </div>

        {showHint && (
          <div className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
            {pick(lesson.exercise.hints[0])}
          </div>
        )}
        {showSolution && (
          <pre className="overflow-x-auto rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 font-mono text-xs text-emerald-900 dark:text-emerald-200">
            {lesson.exercise.solutionCode}
          </pre>
        )}
      </section>

      {/* Chapter Quiz */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <ClipboardCheck className="h-4 w-4 text-cyan-500" />
            <span>{isHi ? 'अध्याय क्विज़ (MCQ)' : 'Chapter Quiz'}</span>
          </div>
          {bestQuiz && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
              Best: {bestQuiz.score}/{bestQuiz.total}
            </span>
          )}
        </div>

        <div className="space-y-4">
          {lesson.quiz.map((q, qIdx) => {
            const picked = answers[q.id];
            return (
              <div
                key={q.id}
                className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#1E2D45] dark:bg-[#101D30]"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {qIdx + 1}. {pick(q.question)}
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = picked === optIdx;
                    const correct = quizSubmitted && optIdx === q.correctIndex;
                    const wrong = quizSubmitted && selected && optIdx !== q.correctIndex;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => {
                          if (quizSubmitted) return;
                          setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                        }}
                        className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                          correct
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                            : wrong
                              ? 'border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-200'
                              : selected
                                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-900 dark:text-cyan-200'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-cyan-500/50 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-slate-200'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {quizSubmitted && (
                  <p className="text-[11px] text-slate-600 dark:text-[#A8B6C8]">
                    {pick(q.explanation)}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleSubmitQuiz}
          disabled={Object.keys(answers).length < lesson.quiz.length}
          className="rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
        >
          {isHi ? 'क्विज़ जमा करें' : 'Check Quiz Answers'}
        </button>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-[#1E2D45] dark:bg-[#050B16]">
          <strong className="text-slate-900 dark:text-white">
            {isHi ? 'अध्याय मूल्यांकन: ' : 'Chapter Assessment Task: '}
          </strong>
          <span className="text-slate-600 dark:text-[#A8B6C8]">{pick(lesson.assessmentPrompt)}</span>
        </div>
      </section>

      {/* Complete & Navigation */}
      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
        {prevChapter ? (
          <button
            type="button"
            onClick={() => onNavigateLesson('python', prevChapter.slug)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:border-cyan-500 dark:border-[#1E2D45] dark:text-[#A8B6C8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Ch {prevChapter.chapterNumber}</span>
          </button>
        ) : (
          <div />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => markLessonComplete(lesson.id)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
              isCompleted
                ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{isCompleted ? 'Completed' : isHi ? 'अध्याय पूरा करें' : 'Mark Complete & Unlock Next'}</span>
          </button>

          {nextChapter && (
            <button
              type="button"
              onClick={() => {
                markLessonComplete(lesson.id);
                onNavigateLesson('python', nextChapter.slug);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              <span>Next: Ch {nextChapter.chapterNumber}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </footer>

      <AcademyTutorDrawer
        languageId="python"
        lessonTitle={lesson.title}
        activeCode={exerciseCode}
        activeError={tutorError}
      />
    </div>
  );
};
