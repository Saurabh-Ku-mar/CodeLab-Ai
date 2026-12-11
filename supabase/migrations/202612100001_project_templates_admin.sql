-- CodeLab AI — Project Template Library, Public Showcase, Admin Authorization & Screenshot Storage
-- Apply via Supabase SQL Editor or `supabase db push` after 202612080001_codelab_schema.sql.

-- 1. Add explicit admin role support to profiles (defaulting strictly to 'user')
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user'
  CHECK (role IN ('user', 'admin'));

-- Helper function to verify administrator privileges safely inside RLS policies
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- 2. Published Projects / Template Library table
CREATE TABLE IF NOT EXISTS public.published_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 140),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 2 AND 120),
  description TEXT NOT NULL CHECK (char_length(description) BETWEEN 4 AND 360),
  full_description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK (char_length(category) BETWEEN 2 AND 60),
  technologies TEXT[] NOT NULL DEFAULT '{}'::text[],
  tags TEXT[] NOT NULL DEFAULT '{}'::text[],
  thumbnail_url TEXT NOT NULL DEFAULT '',
  html_code TEXT NOT NULL DEFAULT '',
  css_code TEXT NOT NULL DEFAULT '',
  js_code TEXT NOT NULL DEFAULT '',
  demo_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  author_name TEXT NOT NULL DEFAULT 'CodeLab Admin',
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  copies_count INTEGER NOT NULL DEFAULT 0 CHECK (copies_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_published_projects_status_pub
  ON public.published_projects (status, published_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_published_projects_category
  ON public.published_projects (category) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_published_projects_featured
  ON public.published_projects (featured, published_at DESC) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_published_projects_technologies
  ON public.published_projects USING GIN (technologies);
CREATE INDEX IF NOT EXISTS idx_published_projects_tags
  ON public.published_projects USING GIN (tags);

-- Auto-maintain updated_at and published_at timestamps
CREATE OR REPLACE FUNCTION public.touch_published_project()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  IF NEW.status = 'published' AND NEW.published_at IS NULL THEN
    NEW.published_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_published_project ON public.published_projects;
CREATE TRIGGER trg_touch_published_project
  BEFORE INSERT OR UPDATE ON public.published_projects
  FOR EACH ROW EXECUTE FUNCTION public.touch_published_project();

-- 3. Row Level Security on published_projects
ALTER TABLE public.published_projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "published_projects_public_read" ON public.published_projects;
CREATE POLICY "published_projects_public_read"
  ON public.published_projects
  FOR SELECT
  USING (status = 'published' OR public.is_admin());

DROP POLICY IF EXISTS "published_projects_admin_insert" ON public.published_projects;
CREATE POLICY "published_projects_admin_insert"
  ON public.published_projects
  FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "published_projects_admin_update" ON public.published_projects;
CREATE POLICY "published_projects_admin_update"
  ON public.published_projects
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "published_projects_admin_delete" ON public.published_projects;
CREATE POLICY "published_projects_admin_delete"
  ON public.published_projects
  FOR DELETE
  USING (public.is_admin());

-- Safe metric counter increment for public visitors (views & copies) without granting UPDATE RLS
CREATE OR REPLACE FUNCTION public.increment_published_project_metric(
  p_slug TEXT,
  p_metric TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_metric = 'view' THEN
    UPDATE public.published_projects
    SET views_count = views_count + 1
    WHERE slug = p_slug AND status = 'published';
  ELSIF p_metric = 'copy' THEN
    UPDATE public.published_projects
    SET copies_count = copies_count + 1
    WHERE slug = p_slug AND status = 'published';
  END IF;
END;
$$;

-- 4. Public read / Admin-only write Storage bucket for project screenshots
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-screenshots',
  'project-screenshots',
  TRUE,
  3145728,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = TRUE,
  file_size_limit = 3145728,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS "screenshots_public_read" ON storage.objects;
CREATE POLICY "screenshots_public_read"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'project-screenshots');

DROP POLICY IF EXISTS "screenshots_admin_insert" ON storage.objects;
CREATE POLICY "screenshots_admin_insert"
  ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'project-screenshots' AND public.is_admin());

DROP POLICY IF EXISTS "screenshots_admin_update" ON storage.objects;
CREATE POLICY "screenshots_admin_update"
  ON storage.objects
  FOR UPDATE
  USING (bucket_id = 'project-screenshots' AND public.is_admin())
  WITH CHECK (bucket_id = 'project-screenshots' AND public.is_admin());

DROP POLICY IF EXISTS "screenshots_admin_delete" ON storage.objects;
CREATE POLICY "screenshots_admin_delete"
  ON storage.objects
  FOR DELETE
  USING (bucket_id = 'project-screenshots' AND public.is_admin());
