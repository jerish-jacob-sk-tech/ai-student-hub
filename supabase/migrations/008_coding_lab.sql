-- Coding Lab: Student submissions & solved problem progress
-- Safe to run repeatedly; includes indexes, owner-only RLS, and GRANTs.

CREATE TABLE IF NOT EXISTS public.coding_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  problem_id TEXT NOT NULL,
  problem_title TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('python', 'java', 'c', 'cpp')),
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'saved'
    CHECK (status IN ('saved', 'passed', 'failed', 'error')),
  passed_tests INTEGER NOT NULL DEFAULT 0,
  total_tests INTEGER NOT NULL DEFAULT 0,
  execution_time_ms INTEGER,
  output TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coding_submissions_user_id ON public.coding_submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_coding_submissions_problem_id ON public.coding_submissions(problem_id);

ALTER TABLE public.coding_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own coding_submissions" ON public.coding_submissions;
CREATE POLICY "Users manage own coding_submissions"
  ON public.coding_submissions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.coding_submissions TO authenticated;
