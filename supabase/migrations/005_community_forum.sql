-- Stage 8: Student Community & Discussion Forum
-- Safe to run repeatedly; includes foreign keys, indexes, and RLS policies.

-- 1. Community Posts
CREATE TABLE IF NOT EXISTS public.community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'Student',
  author_department TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  likes_count INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_posts_user_id ON public.community_posts(user_id);
CREATE INDEX IF NOT EXISTS idx_community_posts_category ON public.community_posts(category);
CREATE INDEX IF NOT EXISTS idx_community_posts_created_at ON public.community_posts(created_at DESC);

-- 2. Community Comments (supports nested replies via parent_id)
CREATE TABLE IF NOT EXISTS public.community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.community_comments(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'Student',
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_comments_post_id ON public.community_comments(post_id);
CREATE INDEX IF NOT EXISTS idx_community_comments_user_id ON public.community_comments(user_id);

-- 3. Community Likes (prevents duplicate likes per user per post)
CREATE TABLE IF NOT EXISTS public.community_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_community_likes_post_id ON public.community_likes(post_id);
CREATE INDEX IF NOT EXISTS idx_community_likes_user_id ON public.community_likes(user_id);

-- 4. Community Reports (moderation queue — private to reporter)
CREATE TABLE IF NOT EXISTS public.community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_reports_post_id ON public.community_reports(post_id);

-- 5. Enable Row Level Security (RLS)
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;

-- Posts: all authenticated students can read; only owners can create/update/delete
DROP POLICY IF EXISTS "Authenticated can view community_posts" ON public.community_posts;
CREATE POLICY "Authenticated can view community_posts"
  ON public.community_posts FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can create own community_posts" ON public.community_posts;
CREATE POLICY "Users can create own community_posts"
  ON public.community_posts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own community_posts" ON public.community_posts;
CREATE POLICY "Users can update own community_posts"
  ON public.community_posts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own community_posts" ON public.community_posts;
CREATE POLICY "Users can delete own community_posts"
  ON public.community_posts FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Comments: all authenticated students can read; only owners can create/update/delete
DROP POLICY IF EXISTS "Authenticated can view community_comments" ON public.community_comments;
CREATE POLICY "Authenticated can view community_comments"
  ON public.community_comments FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can create own community_comments" ON public.community_comments;
CREATE POLICY "Users can create own community_comments"
  ON public.community_comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own community_comments" ON public.community_comments;
CREATE POLICY "Users can update own community_comments"
  ON public.community_comments FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own community_comments" ON public.community_comments;
CREATE POLICY "Users can delete own community_comments"
  ON public.community_comments FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Likes: all authenticated can read counts; users manage only their own likes
DROP POLICY IF EXISTS "Authenticated can view community_likes" ON public.community_likes;
CREATE POLICY "Authenticated can view community_likes"
  ON public.community_likes FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can insert own community_likes" ON public.community_likes;
CREATE POLICY "Users can insert own community_likes"
  ON public.community_likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own community_likes" ON public.community_likes;
CREATE POLICY "Users can delete own community_likes"
  ON public.community_likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Reports: students can submit reports and view only their own reports
DROP POLICY IF EXISTS "Users can insert own community_reports" ON public.community_reports;
CREATE POLICY "Users can insert own community_reports"
  ON public.community_reports FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users can view own community_reports" ON public.community_reports;
CREATE POLICY "Users can view own community_reports"
  ON public.community_reports FOR SELECT TO authenticated USING (auth.uid() = reporter_id);

-- 6. Explicit table privileges for authenticated users (RLS still enforces row ownership)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_posts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_comments TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.community_likes TO authenticated;
GRANT SELECT, INSERT ON public.community_reports TO authenticated;
