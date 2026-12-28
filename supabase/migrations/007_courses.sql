-- My Courses: College Subjects & Online Courses
-- Safe to run repeatedly; includes indexes, owner-only RLS, and GRANTs.

CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_type TEXT NOT NULL DEFAULT 'college'
    CHECK (course_type IN ('college', 'online')),
  title TEXT NOT NULL,
  subject_code TEXT NOT NULL DEFAULT '',
  semester TEXT NOT NULL DEFAULT 'Semester 1',
  faculty TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  course_url TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  progress_percent INTEGER NOT NULL DEFAULT 0
    CHECK (progress_percent >= 0 AND progress_percent <= 100),
  status TEXT NOT NULL DEFAULT 'ongoing'
    CHECK (status IN ('ongoing', 'completed', 'pending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses(user_id);
CREATE INDEX IF NOT EXISTS idx_courses_semester ON public.courses(semester);

ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own courses" ON public.courses;
CREATE POLICY "Users manage own courses"
  ON public.courses FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
