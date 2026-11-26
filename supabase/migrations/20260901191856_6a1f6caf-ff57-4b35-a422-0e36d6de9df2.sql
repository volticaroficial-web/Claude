CREATE TABLE IF NOT EXISTS public.obd_affiliate_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid,
  email text,
  source text NOT NULL DEFAULT 'unknown',
  product_key text NOT NULL DEFAULT 'default',
  target_url text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS obd_affiliate_clicks_created_idx ON public.obd_affiliate_clicks (created_at DESC);

GRANT ALL ON public.obd_affiliate_clicks TO service_role;
GRANT SELECT ON public.obd_affiliate_clicks TO authenticated;

ALTER TABLE public.obd_affiliate_clicks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read affiliate clicks" ON public.obd_affiliate_clicks;
CREATE POLICY "Admins can read affiliate clicks"
ON public.obd_affiliate_clicks FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.app_settings (key, value)
VALUES
  ('obd_affiliate_url', to_jsonb('https://meli.la/1NSfitD'::text)),
  ('obd_affiliate_label', to_jsonb('Scanner OBD2 Bluetooth BLE recomendado'::text))
ON CONFLICT (key) DO NOTHING;