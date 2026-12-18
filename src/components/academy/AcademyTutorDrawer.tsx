import React, { useEffect, useState } from 'react';
import { AlertCircle, BookOpen, Lightbulb, Send, Sparkles, X } from 'lucide-react';
import { useAcademyStore } from '../../store/useAcademyStore';
import type { AcademyLanguageId, AcademyTutorAction } from '../../types/academy';

interface TutorResponsePayload {
  summary: string;
  explanation: string;
  analogy?: string;
  guidingQuestion?: string;
  hint?: string;
  suggestedCode?: string;
  model?: string;
}

interface TutorMessage {
  id: string;
  role: 'user' | 'tutor' | 'error';
  promptText?: string;
  payload?: TutorResponsePayload;
  errorText?: string;
}

interface AcademyTutorDrawerProps {
  languageId: AcademyLanguageId;
  lessonTitle?: string;
  activeCode?: string;
  activeError?: string;
}

const TUTOR_QUICK_ACTIONS: Array<{
  action: AcademyTutorAction;
  label: string;
  prompt: string;
}> = [
  {
    action: 'explain-concept',
    label: 'Explain this concept simply',
    prompt: 'Explain the main concept of this lesson in very simple beginner language.',
  },
  {
    action: 'teach-hinglish',
    label: 'Teach in Hinglish',
    prompt: 'Explain this topic in natural conversational Hinglish with a daily-life example.',
  },
  {
    action: 'give-example',
    label: 'Give another real-world example',
    prompt: 'Show a fresh beginner-friendly real-world example for this topic.',
  },
  {
    action: 'explain-error',
    label: 'Explain my error',
    prompt: 'Why did my code fail and how do I fix the root cause?',
  },
  {
    action: 'explain-code',
    label: 'Explain this code line by line',
    prompt: 'Walk through the current code line by line for a complete beginner.',
  },
  {
    action: 'give-hint',
    label: 'Give me a hint',
    prompt: 'I am stuck on the exercise. Give me a helpful small hint without spoiling the full solution.',
  },
  {
    action: 'generate-practice',
    label: 'Generate a practice question',
    prompt: 'Create a short beginner practice question with a small check on this lesson.',
  },
  {
    action: 'recommend-next',
    label: 'Recommend what to study next',
    prompt: 'Based on my completed lessons, what should I study next and why?',
  },
];

export const AcademyTutorDrawer: React.FC<AcademyTutorDrawerProps> = ({
  languageId,
  lessonTitle,
  activeCode,
  activeError,
}) => {
  const tutorOpen = useAcademyStore((s) => s.tutorOpen);
  const tutorInitialPrompt = useAcademyStore((s) => s.tutorInitialPrompt);
  const teachingLanguage = useAcademyStore((s) => s.teachingLanguage);
  const completedLessonIds = useAcademyStore((s) => s.completedLessonIds);
  const closeTutorDrawer = useAcademyStore((s) => s.closeTutorDrawer);

  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<TutorMessage[]>([]);

  const askTutor = async (action: AcademyTutorAction, promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: TutorMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      promptText: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await fetch('/api/academy/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          teachingLanguage,
          languageId,
          lessonTitle,
          prompt: trimmed,
          code: activeCode?.slice(0, 8000),
          errorMessage: activeError?.slice(0, 1500),
          completedLessonsCount: completedLessonIds.length,
          revealSolution: false,
        }),
      });
      const data = (await res.json()) as TutorResponsePayload & { error?: string };
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'error',
            errorText: data.error || 'AI Tutor could not answer right now.',
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `t_${Date.now()}`,
          role: 'tutor',
          payload: data,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'error',
          errorText: 'Network error reaching /api/academy/tutor. Local lessons and runtimes still work.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tutorOpen && tutorInitialPrompt) {
      void askTutor('explain-error', tutorInitialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutorOpen, tutorInitialPrompt]);

  if (!tutorOpen) return null;

  return (
    <aside
      aria-label="AI Personal Tutor"
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-[#1E2D45] dark:bg-[#091426]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-[#1E2D45]">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan-500" />
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-[#F1F5F9]">
              CodeLab AI Tutor
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-[#A8B6C8]">
              {languageId.toUpperCase()} · {teachingLanguage === 'hinglish' ? 'Hinglish Mode' : 'English Mode'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={closeTutorDrawer}
          aria-label="Close AI Tutor"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Quick Pedagogical Actions */}
      <div className="border-b border-slate-200 bg-slate-50 p-3 dark:border-[#1E2D45] dark:bg-[#050B16]">
        <div className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-[#A8B6C8]">
          Quick Learning Actions
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TUTOR_QUICK_ACTIONS.map((qa) => (
            <button
              key={qa.action}
              type="button"
              disabled={loading}
              onClick={() => void askTutor(qa.action, qa.prompt)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500 hover:text-cyan-700 disabled:opacity-50 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#A8B6C8] dark:hover:text-cyan-300"
            >
              {qa.label}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation Feed */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#A8B6C8]">
            <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-[#F1F5F9]">
              <BookOpen className="h-4 w-4 text-cyan-500" />
              <span>Beginner-First Mentor Ready</span>
            </div>
            <p>
              {teachingLanguage === 'hinglish'
                ? 'Koi bhi concept, error ya code line samajhni ho toh upar quick button dabao ya neeche apna sawal poochho. Main step-by-step guide karunga!'
                : 'Pick a quick learning button above or ask any question below. Hints guide you gently without spoiling exercises.'}
            </p>
          </div>
        )}

        {messages.map((m) => {
          if (m.role === 'user') {
            return (
              <div
                key={m.id}
                className="ml-6 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs text-slate-900 dark:text-[#F1F5F9]"
              >
                {m.promptText}
              </div>
            );
          }
          if (m.role === 'error') {
            return (
              <div
                key={m.id}
                className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{m.errorText}</span>
              </div>
            );
          }
          const p = m.payload;
          if (!p) return null;
          return (
            <div
              key={m.id}
              className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-[#1E2D45] dark:bg-[#101D30]"
            >
              <div className="font-semibold text-cyan-700 dark:text-cyan-300">{p.summary}</div>
              <p className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-[#F1F5F9]">
                {p.explanation}
              </p>
              {p.analogy && (
                <p className="rounded-lg bg-white p-2 text-slate-600 dark:bg-[#091426] dark:text-[#A8B6C8]">
                  <strong className="text-slate-900 dark:text-[#F1F5F9]">Analogy: </strong>
                  {p.analogy}
                </p>
              )}
              {p.hint && (
                <div className="flex items-start gap-1.5 rounded-lg bg-cyan-500/10 p-2 text-cyan-900 dark:text-cyan-200">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{p.hint}</span>
                </div>
              )}
              {p.guidingQuestion && (
                <p className="italic text-slate-600 dark:text-[#A8B6C8]">
                  Think about: {p.guidingQuestion}
                </p>
              )}
              {p.suggestedCode && (
                <pre className="overflow-auto rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-800 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-emerald-300">
                  {p.suggestedCode}
                </pre>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#A8B6C8]">
            Thinking through a beginner-friendly explanation...
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const text = question.trim();
          if (!text) return;
          setQuestion('');
          void askTutor('freeform', text);
        }}
        className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-[#1E2D45]"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            teachingLanguage === 'hinglish'
              ? 'Apna sawal poochho...'
              : 'Ask your coding tutor...'
          }
          className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9]"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Send question to AI Tutor"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-600 text-white hover:bg-cyan-500 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );
};
