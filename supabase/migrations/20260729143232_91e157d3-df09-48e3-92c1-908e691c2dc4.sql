
-- 1) Ajusta listing_views: adiciona política de UPDATE anônimo (upsert)
DROP POLICY IF EXISTS "Anyone update view" ON public.listing_views;
CREATE POLICY "Anyone update view" ON public.listing_views
  FOR UPDATE TO anon, authenticated
  USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON public.listing_views TO anon, authenticated;
GRANT ALL ON public.listing_views TO service_role;

-- Função de bump segura (upsert atômico) — retorna nova contagem
CREATE OR REPLACE FUNCTION public.bump_listing_view(_listing_id text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count integer;
BEGIN
  IF _listing_id IS NULL OR length(_listing_id) = 0 THEN
    RETURN 0;
  END IF;
  INSERT INTO public.listing_views (listing_id, view_count, last_viewed)
    VALUES (_listing_id, 1, now())
  ON CONFLICT (listing_id) DO UPDATE
    SET view_count = public.listing_views.view_count + 1,
        last_viewed = now()
  RETURNING view_count INTO new_count;
  RETURN new_count;
END;
$$;

REVOKE ALL ON FUNCTION public.bump_listing_view(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bump_listing_view(text) TO anon, authenticated, service_role;

-- 2) Cliques
CREATE TABLE IF NOT EXISTS public.listing_clicks (
  id bigserial PRIMARY KEY,
  listing_id text NOT NULL,
  click_type text NOT NULL CHECK (click_type IN ('whatsapp','contact','external','phone','obd_request')),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS listing_clicks_listing_idx ON public.listing_clicks (listing_id, created_at DESC);
CREATE INDEX IF NOT EXISTS listing_clicks_type_idx ON public.listing_clicks (click_type);

GRANT SELECT, INSERT ON public.listing_clicks TO anon, authenticated;
GRANT ALL ON public.listing_clicks TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.listing_clicks_id_seq TO anon, authenticated;

ALTER TABLE public.listing_clicks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can log clicks" ON public.listing_clicks;
CREATE POLICY "Anyone can log clicks" ON public.listing_clicks
  FOR INSERT TO anon, authenticated WITH CHECK (listing_id IS NOT NULL AND length(listing_id) > 0);
DROP POLICY IF EXISTS "Admins read all clicks" ON public.listing_clicks;
CREATE POLICY "Admins read all clicks" ON public.listing_clicks
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 3) app_settings — chave/valor global (admin-only)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins manage app_settings" ON public.app_settings;
CREATE POLICY "Admins manage app_settings" ON public.app_settings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Semente
INSERT INTO public.app_settings (key, value) VALUES
  ('listing_view_multiplier', '5'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 4) Controle de e-mail por dezena
CREATE TABLE IF NOT EXISTS public.listing_view_email_state (
  listing_id text PRIMARY KEY,
  last_notified_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.listing_view_email_state TO anon, authenticated;
GRANT ALL ON public.listing_view_email_state TO service_role;

ALTER TABLE public.listing_view_email_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read view email state" ON public.listing_view_email_state;
CREATE POLICY "Admins read view email state" ON public.listing_view_email_state
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
