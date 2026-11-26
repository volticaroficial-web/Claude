
-- ============ COMMUNITY: POSTS ============
CREATE TABLE public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 4000),
  image_url text,
  model_id integer REFERENCES public.vehicle_models(id) ON DELETE SET NULL,
  likes_count integer NOT NULL DEFAULT 0,
  comments_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_community_posts_created ON public.community_posts(created_at DESC);
CREATE INDEX idx_community_posts_author ON public.community_posts(author_id);
CREATE INDEX idx_community_posts_model ON public.community_posts(model_id);

GRANT SELECT ON public.community_posts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_posts TO authenticated;
GRANT ALL ON public.community_posts TO service_role;

ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read posts" ON public.community_posts FOR SELECT USING (true);
CREATE POLICY "Auth users insert posts" ON public.community_posts FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Authors update own posts" ON public.community_posts FOR UPDATE TO authenticated USING (auth.uid() = author_id) WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Authors delete own posts" ON public.community_posts FOR DELETE TO authenticated USING (auth.uid() = author_id);

CREATE TRIGGER trg_community_posts_updated BEFORE UPDATE ON public.community_posts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ COMMUNITY: COMMENTS ============
CREATE TABLE public.community_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.community_comments(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_community_comments_post ON public.community_comments(post_id, created_at);
CREATE INDEX idx_community_comments_author ON public.community_comments(author_id);

GRANT SELECT ON public.community_comments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_comments TO authenticated;
GRANT ALL ON public.community_comments TO service_role;

ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read comments" ON public.community_comments FOR SELECT USING (true);
CREATE POLICY "Auth users insert comments" ON public.community_comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Authors update own comments" ON public.community_comments FOR UPDATE TO authenticated USING (auth.uid() = author_id) WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Authors delete own comments" ON public.community_comments FOR DELETE TO authenticated USING (auth.uid() = author_id);

-- ============ COMMUNITY: LIKES ============
CREATE TABLE public.community_likes (
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX idx_community_likes_user ON public.community_likes(user_id);

GRANT SELECT ON public.community_likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.community_likes TO authenticated;
GRANT ALL ON public.community_likes TO service_role;

ALTER TABLE public.community_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read likes" ON public.community_likes FOR SELECT USING (true);
CREATE POLICY "Auth users like" ON public.community_likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Auth users unlike own" ON public.community_likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ COMMUNITY: PROFILES (display name + avatar) ============
CREATE TABLE public.community_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  avatar_url text,
  bio text,
  vehicle_model_id integer REFERENCES public.vehicle_models(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.community_profiles TO anon;
GRANT SELECT, INSERT, UPDATE ON public.community_profiles TO authenticated;
GRANT ALL ON public.community_profiles TO service_role;

ALTER TABLE public.community_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read profiles" ON public.community_profiles FOR SELECT USING (true);
CREATE POLICY "Own insert profile" ON public.community_profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own update profile" ON public.community_profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_community_profiles_updated BEFORE UPDATE ON public.community_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ USER NOTIFICATIONS (per-user inbox) ============
CREATE TABLE public.user_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  type text NOT NULL,
  title text NOT NULL,
  body text,
  link text,
  post_id uuid REFERENCES public.community_posts(id) ON DELETE CASCADE,
  comment_id uuid REFERENCES public.community_comments(id) ON DELETE CASCADE,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_user_notifications_user_read ON public.user_notifications(user_id, read, created_at DESC);

GRANT SELECT, UPDATE, DELETE ON public.user_notifications TO authenticated;
GRANT ALL ON public.user_notifications TO service_role;

ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own read notifications" ON public.user_notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own update notifications" ON public.user_notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own delete notifications" ON public.user_notifications FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ TRIGGERS: counters + notifications ============
CREATE OR REPLACE FUNCTION public.community_handle_comment_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE post_author uuid; parent_author uuid; post_excerpt text;
BEGIN
  UPDATE public.community_posts SET comments_count = comments_count + 1 WHERE id = NEW.post_id;
  SELECT author_id, left(content, 80) INTO post_author, post_excerpt FROM public.community_posts WHERE id = NEW.post_id;
  -- Notify post author (not on own comments)
  IF post_author IS NOT NULL AND post_author <> NEW.author_id THEN
    INSERT INTO public.user_notifications (user_id, actor_id, type, title, body, post_id, comment_id, link)
    VALUES (post_author, NEW.author_id, 'comment', 'Novo comentário no seu post', left(NEW.content, 140), NEW.post_id, NEW.id, '/comunidade/post/' || NEW.post_id::text);
  END IF;
  -- Notify parent comment author on reply
  IF NEW.parent_id IS NOT NULL THEN
    SELECT author_id INTO parent_author FROM public.community_comments WHERE id = NEW.parent_id;
    IF parent_author IS NOT NULL AND parent_author <> NEW.author_id AND parent_author <> post_author THEN
      INSERT INTO public.user_notifications (user_id, actor_id, type, title, body, post_id, comment_id, link)
      VALUES (parent_author, NEW.author_id, 'reply', 'Resposta ao seu comentário', left(NEW.content, 140), NEW.post_id, NEW.id, '/comunidade/post/' || NEW.post_id::text);
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_community_comment_insert AFTER INSERT ON public.community_comments FOR EACH ROW EXECUTE FUNCTION public.community_handle_comment_insert();

CREATE OR REPLACE FUNCTION public.community_handle_comment_delete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  UPDATE public.community_posts SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = OLD.post_id;
  RETURN OLD;
END $$;
CREATE TRIGGER trg_community_comment_delete AFTER DELETE ON public.community_comments FOR EACH ROW EXECUTE FUNCTION public.community_handle_comment_delete();

CREATE OR REPLACE FUNCTION public.community_handle_like_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE post_author uuid;
BEGIN
  UPDATE public.community_posts SET likes_count = likes_count + 1 WHERE id = NEW.post_id;
  SELECT author_id INTO post_author FROM public.community_posts WHERE id = NEW.post_id;
  IF post_author IS NOT NULL AND post_author <> NEW.user_id THEN
    INSERT INTO public.user_notifications (user_id, actor_id, type, title, post_id, link)
    VALUES (post_author, NEW.user_id, 'like', 'Curtiram seu post', NEW.post_id, '/comunidade/post/' || NEW.post_id::text);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_community_like_insert AFTER INSERT ON public.community_likes FOR EACH ROW EXECUTE FUNCTION public.community_handle_like_insert();

CREATE OR REPLACE FUNCTION public.community_handle_like_delete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  UPDATE public.community_posts SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = OLD.post_id;
  RETURN OLD;
END $$;
CREATE TRIGGER trg_community_like_delete AFTER DELETE ON public.community_likes FOR EACH ROW EXECUTE FUNCTION public.community_handle_like_delete();

-- ============ ENABLE REALTIME ============
ALTER PUBLICATION supabase_realtime ADD TABLE public.community_posts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.community_comments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.community_likes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_notifications;
