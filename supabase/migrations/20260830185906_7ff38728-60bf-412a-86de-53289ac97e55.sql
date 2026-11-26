CREATE TABLE public.obd_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  auth_user_id uuid,
  status text NOT NULL DEFAULT 'allowed',
  note text,
  granted_by uuid,
  expires_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obd_access_email_unique UNIQUE (email),
  CONSTRAINT obd_access_status_chk CHECK (status IN ('allowed','blocked'))
);

GRANT SELECT ON public.obd_access TO authenticated;
GRANT ALL ON public.obd_access TO service_role;
ALTER TABLE public.obd_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "obd_access_self_select" ON public.obd_access
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR lower(email) = lower(coalesce(auth.jwt() ->> 'email','')));

CREATE POLICY "obd_access_admin_all" ON public.obd_access
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX obd_access_email_idx ON public.obd_access (lower(email));
CREATE INDEX obd_access_user_idx ON public.obd_access (auth_user_id);

CREATE TRIGGER trg_obd_access_updated_at
  BEFORE UPDATE ON public.obd_access
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.obd_access_events (
  id bigserial PRIMARY KEY,
  auth_user_id uuid,
  email text,
  event_type text NOT NULL,
  route text,
  detail text,
  duration_ms integer,
  platform text,
  device_model text,
  app_version text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.obd_access_events TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.obd_access_events_id_seq TO authenticated;
GRANT ALL ON public.obd_access_events TO service_role;
GRANT ALL ON SEQUENCE public.obd_access_events_id_seq TO service_role;
ALTER TABLE public.obd_access_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "obd_access_events_self_insert" ON public.obd_access_events
  FOR INSERT TO authenticated
  WITH CHECK (auth_user_id = auth.uid());

CREATE POLICY "obd_access_events_self_select" ON public.obd_access_events
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

CREATE POLICY "obd_access_events_admin_all" ON public.obd_access_events
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX obd_access_events_user_idx ON public.obd_access_events (auth_user_id, created_at DESC);
CREATE INDEX obd_access_events_email_idx ON public.obd_access_events (lower(email), created_at DESC);

INSERT INTO public.app_settings (key, value)
VALUES ('obd_public_access', '{"enabled": false}'::jsonb)
ON CONFLICT (key) DO NOTHING;