CREATE TABLE public.app_installs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  device_id text NOT NULL UNIQUE,
  platform text NOT NULL,
  os_version text,
  app_version text,
  build_number text,
  device_model text,
  locale text,
  auth_user_id uuid,
  first_open_at timestamptz NOT NULL DEFAULT now(),
  last_open_at timestamptz NOT NULL DEFAULT now(),
  open_count integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_app_installs_first_open ON public.app_installs (first_open_at DESC);
CREATE INDEX idx_app_installs_platform ON public.app_installs (platform);

GRANT SELECT, INSERT, UPDATE ON public.app_installs TO anon;
GRANT SELECT, INSERT, UPDATE ON public.app_installs TO authenticated;
GRANT ALL ON public.app_installs TO service_role;

ALTER TABLE public.app_installs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anyone can register an install"
  ON public.app_installs FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "anyone can refresh own device row"
  ON public.app_installs FOR UPDATE TO anon, authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "admins can read installs"
  ON public.app_installs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_app_installs_updated_at
  BEFORE UPDATE ON public.app_installs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();