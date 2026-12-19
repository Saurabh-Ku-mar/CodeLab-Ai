-- Additive migration: CodeLab AI Python Developer Workspace Ecosystem
-- Creates all required Python Academy, submission, project, streak, reminder,
-- push subscription, and achievement tables with strict Row Level Security (RLS).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  avatar_url text,
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hinglish')),
  role text NOT NULL DEFAULT 'learner' CHECK (role IN ('learner', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.python_chapters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_number integer NOT NULL UNIQUE CHECK (chapter_number BETWEEN 1 AND 100),
  slug text NOT NULL UNIQUE,
  stage text NOT NULL CHECK (stage IN ('Beginner', 'Intermediate', 'Advanced', 'Professional', 'Projects')),
  title text NOT NULL,
  summary_en text NOT NULL,
  summary_hi text NOT NULL,
  estimated_minutes integer NOT NULL DEFAULT 20,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.python_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id uuid NOT NULL REFERENCES public.python_chapters(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  content_en jsonb NOT NULL DEFAULT '{}'::jsonb,
  content_hi jsonb NOT NULL DEFAULT '{}'::jsonb,
  example_code text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.python_exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id uuid NOT NULL REFERENCES public.python_chapters(id) ON DELETE CASCADE,
  title text NOT NULL,
  prompt_en text NOT NULL,
  prompt_hi text NOT NULL,
  starter_code text NOT NULL DEFAULT '',
  solution_code text NOT NULL DEFAULT '',
  test_cases jsonb NOT NULL DEFAULT '[]'::jsonb,
  difficulty text NOT NULL DEFAULT 'Beginner',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.python_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id uuid NOT NULL REFERENCES public.python_chapters(id) ON DELETE CASCADE,
  question_en text NOT NULL,
  question_hi text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct_index integer NOT NULL CHECK (correct_index >= 0),
  explanation_en text NOT NULL DEFAULT '',
  explanation_hi text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_progress (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  teaching_language text NOT NULL DEFAULT 'en' CHECK (teaching_language IN ('en', 'hinglish')),
  active_lesson_slug text NOT NULL DEFAULT 'what-is-python-and-print',
  revision_mode boolean NOT NULL DEFAULT false,
  daily_target_minutes integer NOT NULL DEFAULT 30 CHECK (daily_target_minutes BETWEEN 5 AND 240),
  daily_lessons_goal integer NOT NULL DEFAULT 1 CHECK (daily_lessons_goal BETWEEN 1 AND 10),
  total_learning_seconds integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_lesson_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  chapter_slug text NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  best_quiz_score integer NOT NULL DEFAULT 0,
  best_quiz_total integer NOT NULL DEFAULT 0,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, chapter_slug)
);

CREATE TABLE IF NOT EXISTS public.python_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('exercise', 'practice', 'daily', 'test')),
  passed boolean NOT NULL DEFAULT false,
  code text NOT NULL,
  output_preview text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  runtime_mode text NOT NULL DEFAULT 'python',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_project_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.user_projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  path text NOT NULL,
  content text NOT NULL DEFAULT '',
  language text NOT NULL DEFAULT 'python',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, path)
);

CREATE TABLE IF NOT EXISTS public.user_streaks (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  streak_days integer NOT NULL DEFAULT 0,
  longest_streak integer NOT NULL DEFAULT 0,
  last_active_date date,
  weekly_activity jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_reminders (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  time_local text NOT NULL DEFAULT '19:00',
  days jsonb NOT NULL DEFAULT '["Mon","Tue","Wed","Thu","Fri"]'::jsonb,
  timezone text NOT NULL DEFAULT 'UTC',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id text NOT NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, achievement_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_python_lessons_chapter ON public.python_lessons(chapter_id);
CREATE INDEX IF NOT EXISTS idx_python_exercises_chapter ON public.python_exercises(chapter_id);
CREATE INDEX IF NOT EXISTS idx_python_quizzes_chapter ON public.python_quizzes(chapter_id);
CREATE INDEX IF NOT EXISTS idx_user_lesson_progress_user ON public.user_lesson_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_python_submissions_user_created ON public.python_submissions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_projects_user ON public.user_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_user_project_files_project ON public.user_project_files(project_id);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON public.push_subscriptions(user_id);

-- Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.python_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.python_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.python_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.python_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.python_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_project_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;

-- Public read policies for published Python curriculum
DROP POLICY IF EXISTS "chapters_public_read" ON public.python_chapters;
CREATE POLICY "chapters_public_read" ON public.python_chapters FOR SELECT USING (is_published = true);

DROP POLICY IF EXISTS "lessons_public_read" ON public.python_lessons;
CREATE POLICY "lessons_public_read" ON public.python_lessons FOR SELECT USING (true);

DROP POLICY IF EXISTS "exercises_public_read" ON public.python_exercises;
CREATE POLICY "exercises_public_read" ON public.python_exercises FOR SELECT USING (true);

DROP POLICY IF EXISTS "quizzes_public_read" ON public.python_quizzes;
CREATE POLICY "quizzes_public_read" ON public.python_quizzes FOR SELECT USING (true);

-- Owner-only policies for user data
DROP POLICY IF EXISTS "profiles_owner_all" ON public.profiles;
CREATE POLICY "profiles_owner_all" ON public.profiles FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "user_progress_owner_all" ON public.user_progress;
CREATE POLICY "user_progress_owner_all" ON public.user_progress FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_lesson_progress_owner_all" ON public.user_lesson_progress;
CREATE POLICY "user_lesson_progress_owner_all" ON public.user_lesson_progress FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "python_submissions_owner_all" ON public.python_submissions;
CREATE POLICY "python_submissions_owner_all" ON public.python_submissions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_projects_owner_all" ON public.user_projects;
CREATE POLICY "user_projects_owner_all" ON public.user_projects FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_project_files_owner_all" ON public.user_project_files;
CREATE POLICY "user_project_files_owner_all" ON public.user_project_files FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_streaks_owner_all" ON public.user_streaks;
CREATE POLICY "user_streaks_owner_all" ON public.user_streaks FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_reminders_owner_all" ON public.user_reminders;
CREATE POLICY "user_reminders_owner_all" ON public.user_reminders FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "push_subscriptions_owner_all" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_owner_all" ON public.push_subscriptions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_achievements_owner_all" ON public.user_achievements;
CREATE POLICY "user_achievements_owner_all" ON public.user_achievements FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
