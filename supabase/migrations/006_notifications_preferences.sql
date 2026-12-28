-- Stage 9: Notifications & User Preferences
-- Reuses existing public.notifications table created in Stage 7.

-- 1. Extend existing notifications table safely
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS link_tab TEXT NOT NULL DEFAULT 'dashboard',
  ADD COLUMN IF NOT EXISTS dedupe_key TEXT;

CREATE INDEX IF NOT EXISTS idx_notifications_user_read
  ON public.notifications(user_id, is_read);

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe
  ON public.notifications(user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;

-- 2. User Preferences table (notification categories & dashboard layout)
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  notify_assignments BOOLEAN NOT NULL DEFAULT TRUE,
  notify_exams BOOLEAN NOT NULL DEFAULT TRUE,
  notify_study BOOLEAN NOT NULL DEFAULT TRUE,
  notify_community BOOLEAN NOT NULL DEFAULT TRUE,
  show_community_on_dashboard BOOLEAN NOT NULL DEFAULT TRUE,
  show_upcoming_on_dashboard BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own user_preferences" ON public.user_preferences;
CREATE POLICY "Users manage own user_preferences"
  ON public.user_preferences FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_preferences TO authenticated;
