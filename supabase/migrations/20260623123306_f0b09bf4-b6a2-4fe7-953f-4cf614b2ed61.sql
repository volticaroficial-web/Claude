
-- OBD: preferências de layout do usuário por veículo
CREATE TABLE public.obd_user_preferences (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  vehicle_id integer NOT NULL,
  overview_cards jsonb NOT NULL DEFAULT '[]'::jsonb,
  dashboard_cards jsonb NOT NULL DEFAULT '[]'::jsonb,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, vehicle_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_user_preferences TO authenticated;
GRANT ALL ON public.obd_user_preferences TO service_role;
ALTER TABLE public.obd_user_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owners manage own obd prefs" ON public.obd_user_preferences
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_obd_user_prefs_updated BEFORE UPDATE ON public.obd_user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- OBD: regras de alerta
CREATE TABLE public.obd_alerts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  vehicle_id integer NOT NULL,
  metric text NOT NULL,
  label text NOT NULL,
  operator text NOT NULL CHECK (operator IN ('gt','lt','gte','lte','eq')),
  threshold numeric NOT NULL,
  unit text,
  enabled boolean NOT NULL DEFAULT true,
  notify_push boolean NOT NULL DEFAULT true,
  cooldown_minutes integer NOT NULL DEFAULT 30,
  last_triggered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_alerts TO authenticated;
GRANT ALL ON public.obd_alerts TO service_role;
ALTER TABLE public.obd_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owners manage own obd alerts" ON public.obd_alerts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_obd_alerts_user_vehicle ON public.obd_alerts(user_id, vehicle_id) WHERE enabled = true;
CREATE TRIGGER trg_obd_alerts_updated BEFORE UPDATE ON public.obd_alerts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- OBD: histórico de eventos de alerta
CREATE TABLE public.obd_alert_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  alert_id uuid NOT NULL REFERENCES public.obd_alerts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  vehicle_id integer NOT NULL,
  metric text NOT NULL,
  value numeric NOT NULL,
  threshold numeric NOT NULL,
  acknowledged boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_alert_events TO authenticated;
GRANT ALL ON public.obd_alert_events TO service_role;
ALTER TABLE public.obd_alert_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owners read own alert events" ON public.obd_alert_events
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "owners insert own alert events" ON public.obd_alert_events
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owners update own alert events" ON public.obd_alert_events
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_obd_alert_events_user_vehicle ON public.obd_alert_events(user_id, vehicle_id, created_at DESC);
