-- Placement Preparation: Mock Test Attempts & Saved HR Interview Answers
-- Safe to run repeatedly; includes indexes, owner-only RLS, and GRANTs.

CREATE TABLE IF NOT EXISTS public.placement_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'mixed',
  score INTEGER NOT NULL DEFAULT 0,
  total_questions INTEGER NOT NULL DEFAULT 0,
  percentage DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_placement_attempts_user_id ON public.placement_attempts(user_id);

CREATE TABLE IF NOT EXISTS public.placement_hr_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, question)
);

CREATE INDEX IF NOT EXISTS idx_placement_hr_notes_user_id ON public.placement_hr_notes(user_id);

ALTER TABLE public.placement_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_hr_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own placement_attempts" ON public.placement_attempts;
CREATE POLICY "Users manage own placement_attempts"
  ON public.placement_attempts FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own placement_hr_notes" ON public.placement_hr_notes;
CREATE POLICY "Users manage own placement_hr_notes"
  ON public.placement_hr_notes FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.placement_attempts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.placement_hr_notes TO authenticated;
