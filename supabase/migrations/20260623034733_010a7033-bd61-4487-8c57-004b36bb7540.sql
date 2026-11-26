
CREATE TABLE public.obd_trips (
  id BIGSERIAL PRIMARY KEY,
  user_vehicle_id BIGINT NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL DEFAULT auth.uid(),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  distance_km NUMERIC(8,2),
  duration_s INTEGER,
  avg_speed NUMERIC(6,2),
  max_speed NUMERIC(6,2),
  avg_consumption NUMERIC(6,2),
  idle_time_s INTEGER,
  max_temp NUMERIC(5,1),
  route_geojson JSONB,
  summary JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_trips TO authenticated;
GRANT ALL ON public.obd_trips TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.obd_trips_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.obd_trips_id_seq TO service_role;
ALTER TABLE public.obd_trips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "trips_owner_all" ON public.obd_trips FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE INDEX obd_trips_vehicle_idx ON public.obd_trips(user_vehicle_id, started_at DESC);

CREATE TABLE public.obd_ai_reports (
  id BIGSERIAL PRIMARY KEY,
  user_vehicle_id BIGINT NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL DEFAULT auth.uid(),
  report_type TEXT NOT NULL CHECK (report_type IN ('weekly','monthly','diagnostic','custom')),
  title TEXT,
  content_md TEXT NOT NULL,
  context_json JSONB,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_ai_reports TO authenticated;
GRANT ALL ON public.obd_ai_reports TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.obd_ai_reports_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.obd_ai_reports_id_seq TO service_role;
ALTER TABLE public.obd_ai_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reports_owner_all" ON public.obd_ai_reports FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE INDEX obd_ai_reports_vehicle_idx ON public.obd_ai_reports(user_vehicle_id, generated_at DESC);

CREATE TABLE public.obd_dtc_laudos (
  id BIGSERIAL PRIMARY KEY,
  user_vehicle_id BIGINT NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL DEFAULT auth.uid(),
  dtc TEXT NOT NULL,
  laudo_json JSONB NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_vehicle_id, dtc)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_dtc_laudos TO authenticated;
GRANT ALL ON public.obd_dtc_laudos TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.obd_dtc_laudos_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.obd_dtc_laudos_id_seq TO service_role;
ALTER TABLE public.obd_dtc_laudos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "laudos_owner_all" ON public.obd_dtc_laudos FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
