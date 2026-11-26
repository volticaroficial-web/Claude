-- 1) Campanhas
CREATE TABLE public.qr_campaigns (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  location TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  notify_admin_each_scan BOOLEAN NOT NULL DEFAULT true,
  notify_admin_conversions BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.qr_campaigns TO authenticated;
GRANT ALL ON public.qr_campaigns TO service_role;
ALTER TABLE public.qr_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read qr_campaigns" ON public.qr_campaigns FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 2) Scans
CREATE TABLE public.qr_scans (
  id BIGSERIAL PRIMARY KEY,
  campaign_id BIGINT REFERENCES public.qr_campaigns(id) ON DELETE SET NULL,
  session_id TEXT NOT NULL,
  auth_user_id UUID,
  ip TEXT,
  user_agent TEXT,
  referer TEXT,
  language TEXT,
  device_type TEXT,         -- mobile | tablet | desktop
  os TEXT,
  browser TEXT,
  country TEXT,
  region TEXT,
  city TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  confidence TEXT NOT NULL DEFAULT 'medium',   -- high | medium | low
  landed_path TEXT,
  screen TEXT,
  timezone TEXT,
  is_pwa BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_qr_scans_campaign_created ON public.qr_scans(campaign_id, created_at DESC);
CREATE INDEX idx_qr_scans_session ON public.qr_scans(session_id);
GRANT SELECT ON public.qr_scans TO authenticated;
GRANT ALL ON public.qr_scans TO service_role;
ALTER TABLE public.qr_scans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read qr_scans" ON public.qr_scans FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 3) Conversões
CREATE TABLE public.qr_scan_conversions (
  id BIGSERIAL PRIMARY KEY,
  scan_id BIGINT REFERENCES public.qr_scans(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  campaign_id BIGINT REFERENCES public.qr_campaigns(id) ON DELETE SET NULL,
  auth_user_id UUID,
  kind TEXT NOT NULL,          -- signup | listing_created | lead | payment_approved | quote_sent | other
  ref_id TEXT,
  amount_cents INTEGER,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_qr_conv_campaign ON public.qr_scan_conversions(campaign_id, created_at DESC);
GRANT SELECT ON public.qr_scan_conversions TO authenticated;
GRANT ALL ON public.qr_scan_conversions TO service_role;
ALTER TABLE public.qr_scan_conversions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read qr_conversions" ON public.qr_scan_conversions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Trigger updated_at
CREATE TRIGGER trg_qr_campaigns_updated BEFORE UPDATE ON public.qr_campaigns
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4) Seed: campanha Colégio Ideal
INSERT INTO public.qr_campaigns (slug, name, location, starts_at, ends_at, notify_admin_each_scan)
VALUES (
  'colegio-ideal-2026-06',
  'Colégio Ideal 26/06 a 27/06',
  'Colégio Ideal',
  '2026-06-26 00:00:00-03',
  '2026-06-27 23:59:59-03',
  true
);