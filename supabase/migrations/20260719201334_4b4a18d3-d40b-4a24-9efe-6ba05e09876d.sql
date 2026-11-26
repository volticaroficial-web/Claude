
CREATE TABLE public.obd_live_shares (
  id BIGSERIAL PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  owner_auth_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_vehicle_id INTEGER NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  vehicle_label TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);

CREATE INDEX obd_live_shares_owner_idx ON public.obd_live_shares (owner_auth_id, created_at DESC);
CREATE INDEX obd_live_shares_vehicle_idx ON public.obd_live_shares (user_vehicle_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_live_shares TO authenticated;
GRANT ALL ON public.obd_live_shares TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.obd_live_shares_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.obd_live_shares_id_seq TO service_role;

ALTER TABLE public.obd_live_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner select own live shares" ON public.obd_live_shares
  FOR SELECT TO authenticated USING (owner_auth_id = auth.uid());
CREATE POLICY "owner insert own live shares" ON public.obd_live_shares
  FOR INSERT TO authenticated WITH CHECK (owner_auth_id = auth.uid());
CREATE POLICY "owner update own live shares" ON public.obd_live_shares
  FOR UPDATE TO authenticated USING (owner_auth_id = auth.uid()) WITH CHECK (owner_auth_id = auth.uid());
CREATE POLICY "owner delete own live shares" ON public.obd_live_shares
  FOR DELETE TO authenticated USING (owner_auth_id = auth.uid());

CREATE OR REPLACE FUNCTION public.get_obd_live_share_meta(_token TEXT)
RETURNS TABLE (
  vehicle_label TEXT,
  note TEXT,
  created_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  active BOOLEAN
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    s.vehicle_label,
    s.note,
    s.created_at,
    s.expires_at,
    (s.revoked_at IS NULL AND s.expires_at > now()) AS active
  FROM public.obd_live_shares s
  WHERE s.token = _token
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.get_obd_live_share_meta(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_obd_live_share_meta(TEXT) TO anon, authenticated;
