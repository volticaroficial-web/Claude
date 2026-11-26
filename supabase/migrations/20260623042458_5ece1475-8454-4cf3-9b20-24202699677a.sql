
-- ============================================================
-- OBD Pro v2 — Passaporte Digital, Conquistas, Insights Diários
-- ============================================================

-- 1) Passaporte (eventos encadeados)
CREATE TABLE IF NOT EXISTS public.obd_passport_events (
  id BIGSERIAL PRIMARY KEY,
  user_vehicle_id INTEGER NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  event_type TEXT NOT NULL,           -- 'mileage' | 'service' | 'dtc' | 'trip' | 'session' | 'note'
  title TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  km INTEGER,
  prev_hash TEXT,
  event_hash TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_obd_passport_vehicle ON public.obd_passport_events(user_vehicle_id, occurred_at DESC);

GRANT SELECT, INSERT ON public.obd_passport_events TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.obd_passport_events_id_seq TO authenticated;
GRANT ALL ON public.obd_passport_events TO service_role;
GRANT ALL ON SEQUENCE public.obd_passport_events_id_seq TO service_role;
-- leitura pública via share_token
GRANT SELECT ON public.obd_passport_events TO anon;

ALTER TABLE public.obd_passport_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can read passport"
  ON public.obd_passport_events FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Owner can insert passport"
  ON public.obd_passport_events FOR INSERT
  TO authenticated WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.user_vehicles v
      JOIN public.users u ON u.id = v.user_id
      WHERE v.id = user_vehicle_id AND u.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "Public read by share token"
  ON public.obd_passport_events FOR SELECT
  TO anon USING (
    EXISTS (
      SELECT 1 FROM public.user_vehicles v
      WHERE v.id = user_vehicle_id AND v.share_token IS NOT NULL
    )
  );

-- 2) Conquistas
CREATE TABLE IF NOT EXISTS public.obd_achievements (
  id BIGSERIAL PRIMARY KEY,
  user_vehicle_id INTEGER NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  badge_key TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE(user_vehicle_id, badge_key)
);
CREATE INDEX IF NOT EXISTS idx_obd_achievements_vehicle ON public.obd_achievements(user_vehicle_id);

GRANT SELECT, INSERT, DELETE ON public.obd_achievements TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.obd_achievements_id_seq TO authenticated;
GRANT ALL ON public.obd_achievements TO service_role;
GRANT ALL ON SEQUENCE public.obd_achievements_id_seq TO service_role;

ALTER TABLE public.obd_achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages achievements"
  ON public.obd_achievements FOR ALL
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 3) Insights diários (cache)
CREATE TABLE IF NOT EXISTS public.obd_insights_daily (
  id BIGSERIAL PRIMARY KEY,
  user_vehicle_id INTEGER NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  date DATE NOT NULL,
  insights JSONB NOT NULL DEFAULT '[]'::jsonb,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_vehicle_id, date)
);
CREATE INDEX IF NOT EXISTS idx_obd_insights_vehicle ON public.obd_insights_daily(user_vehicle_id, date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_insights_daily TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.obd_insights_daily_id_seq TO authenticated;
GRANT ALL ON public.obd_insights_daily TO service_role;
GRANT ALL ON SEQUENCE public.obd_insights_daily_id_seq TO service_role;

ALTER TABLE public.obd_insights_daily ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages insights"
  ON public.obd_insights_daily FOR ALL
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
