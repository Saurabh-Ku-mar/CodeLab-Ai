-- CodeLab Academy — PostgreSQL Schema, Indexes, Triggers & Row Level Security
-- Safe additive migration extending CodeLab AI schema without altering existing tables.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Languages
CREATE TABLE IF NOT EXISTS public.academy_languages (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'Beginner',
  runtime_label TEXT NOT NULL,
  browser_runnable BOOLEAN NOT NULL DEFAULT FALSE,
  sandbox_required BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Courses
CREATE TABLE IF NOT EXISTS public.academy_courses (
  id TEXT PRIMARY KEY,
  language_id TEXT NOT NULL REFERENCES public.academy_languages(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  tagline_en TEXT NOT NULL,
  tagline_hinglish TEXT NOT NULL,
  description_en TEXT NOT NULL,
  description_hinglish TEXT NOT NULL,
  estimated_hours NUMERIC(4,1) NOT NULL DEFAULT 4.0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_academy_courses_lang ON public.academy_courses (language_id);

-- 3. Modules
CREATE TABLE IF NOT EXISTS public.academy_modules (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES public.academy_courses(id) ON DELETE CASCADE,
  language_id TEXT NOT NULL REFERENCES public.academy_languages(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  summary_en TEXT NOT NULL DEFAULT '',
  summary_hinglish TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_academy_modules_course ON public.academy_modules (course_id, sort_order);

-- 4. Lessons
CREATE TABLE IF NOT EXISTS public.academy_lessons (
  id TEXT PRIMARY KEY,
  module_id TEXT NOT NULL REFERENCES public.academy_modules(id) ON DELETE CASCADE,
  language_id TEXT NOT NULL REFERENCES public.academy_languages(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  estimated_minutes INTEGER NOT NULL DEFAULT 10,
  difficulty TEXT NOT NULL DEFAULT 'Beginner',
  content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (language_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_academy_lessons_module ON public.academy_lessons (module_id, sort_order);

-- 5. Interactive Examples
CREATE TABLE IF NOT EXISTS public.academy_examples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id TEXT NOT NULL REFERENCES public.academy_lessons(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  starter_code TEXT NOT NULL,
  stdin_sample TEXT,
  expected_output TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_academy_examples_lesson ON public.academy_examples (lesson_id);

-- 6. Exercises (Lesson & Practice Arena)
CREATE TABLE IF NOT EXISTS public.academy_exercises (
  id TEXT PRIMARY KEY,
  language_id TEXT NOT NULL REFERENCES public.academy_languages(id) ON DELETE CASCADE,
  lesson_id TEXT REFERENCES public.academy_lessons(id) ON DELETE SET NULL,
  exercise_type TEXT NOT NULL CHECK (exercise_type IN ('mcq', 'predict-output', 'find-error', 'debug', 'write-code')),
  difficulty TEXT NOT NULL DEFAULT 'Beginner',
  topic TEXT NOT NULL DEFAULT 'General',
  title TEXT NOT NULL,
  prompt_en TEXT NOT NULL,
  prompt_hinglish TEXT NOT NULL,
  starter_code TEXT,
  solution_code TEXT,
  hints_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_academy_exercises_lang_diff ON public.academy_exercises (language_id, difficulty);

-- 7. Exercise Test Cases
CREATE TABLE IF NOT EXISTS public.academy_test_cases (
  id TEXT PRIMARY KEY,
  exercise_id TEXT NOT NULL REFERENCES public.academy_exercises(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  stdin TEXT,
  expected_contains JSONB,
  expected_exact TEXT,
  expected_pattern TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_academy_test_cases_exercise ON public.academy_test_cases (exercise_id, sort_order);

-- 8. Quiz Questions
CREATE TABLE IF NOT EXISTS public.academy_quiz_questions (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES public.academy_lessons(id) ON DELETE CASCADE,
  question_en TEXT NOT NULL,
  question_hinglish TEXT NOT NULL,
  options_json JSONB NOT NULL,
  correct_index INTEGER NOT NULL CHECK (correct_index >= 0),
  explanation_en TEXT NOT NULL,
  explanation_hinglish TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_academy_quiz_lesson ON public.academy_quiz_questions (lesson_id);

-- 9. Guided Projects
CREATE TABLE IF NOT EXISTS public.academy_projects (
  id TEXT PRIMARY KEY,
  language_id TEXT NOT NULL REFERENCES public.academy_languages(id) ON DELETE CASCADE,
  difficulty TEXT NOT NULL DEFAULT 'Beginner',
  title TEXT NOT NULL,
  estimated_minutes INTEGER NOT NULL DEFAULT 25,
  goal_en TEXT NOT NULL,
  goal_hinglish TEXT NOT NULL,
  starter_files_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  checklist_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_academy_projects_lang ON public.academy_projects (language_id);

-- 10. User Progress (Per-User Private Sync)
CREATE TABLE IF NOT EXISTS public.academy_user_progress (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  teaching_language TEXT NOT NULL DEFAULT 'en' CHECK (teaching_language IN ('en', 'hinglish')),
  active_language_id TEXT NOT NULL DEFAULT 'python',
  active_lesson_slug TEXT NOT NULL DEFAULT 'what-is-python-and-print',
  completed_lesson_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_exercise_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  solved_practice_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_project_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  solved_daily_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  quiz_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  project_checklists JSONB NOT NULL DEFAULT '{}'::jsonb,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_active_date TEXT,
  total_learning_seconds INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. User Achievements
CREATE TABLE IF NOT EXISTS public.academy_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, achievement_id)
);

CREATE INDEX IF NOT EXISTS idx_academy_achievements_user ON public.academy_achievements (user_id);

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_academy_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_academy_progress_updated_at ON public.academy_user_progress;
CREATE TRIGGER trg_academy_progress_updated_at
  BEFORE UPDATE ON public.academy_user_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_academy_updated_at();

-- Enable Row Level Security
ALTER TABLE public.academy_languages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_examples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_test_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_achievements ENABLE ROW LEVEL SECURITY;

-- Public Read Policies for Curriculum Tables
CREATE POLICY "Public read academy_languages" ON public.academy_languages FOR SELECT USING (true);
CREATE POLICY "Public read academy_courses" ON public.academy_courses FOR SELECT USING (is_published = true);
CREATE POLICY "Public read academy_modules" ON public.academy_modules FOR SELECT USING (true);
CREATE POLICY "Public read academy_lessons" ON public.academy_lessons FOR SELECT USING (true);
CREATE POLICY "Public read academy_examples" ON public.academy_examples FOR SELECT USING (true);
CREATE POLICY "Public read academy_exercises" ON public.academy_exercises FOR SELECT USING (true);
CREATE POLICY "Public read academy_test_cases" ON public.academy_test_cases FOR SELECT USING (true);
CREATE POLICY "Public read academy_quiz_questions" ON public.academy_quiz_questions FOR SELECT USING (true);
CREATE POLICY "Public read academy_projects" ON public.academy_projects FOR SELECT USING (true);

-- Strict Owner-Only Policies for User Progress & Achievements
CREATE POLICY "Owner select academy_user_progress" ON public.academy_user_progress
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner insert academy_user_progress" ON public.academy_user_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner update academy_user_progress" ON public.academy_user_progress
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner delete academy_user_progress" ON public.academy_user_progress
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Owner select academy_achievements" ON public.academy_achievements
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner insert academy_achievements" ON public.academy_achievements
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner delete academy_achievements" ON public.academy_achievements
  FOR DELETE USING (auth.uid() = user_id);
