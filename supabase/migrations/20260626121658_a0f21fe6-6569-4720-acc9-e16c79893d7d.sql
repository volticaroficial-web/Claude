
CREATE TABLE public.obd_insight_dismissals (
  id BIGSERIAL PRIMARY KEY,
  user_vehicle_id INTEGER NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  pid TEXT NOT NULL,
  stat TEXT NOT NULL,
  dismissed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  dismissed_by UUID NOT NULL DEFAULT auth.uid(),
  UNIQUE (user_vehicle_id, pid, stat)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_insight_dismissals TO authenticated;
GRANT ALL ON public.obd_insight_dismissals TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.obd_insight_dismissals_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.obd_insight_dismissals_id_seq TO service_role;
ALTER TABLE public.obd_insight_dismissals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner can manage insight dismissals" ON public.obd_insight_dismissals
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_vehicles v JOIN public.users u ON u.id = v.user_id
                  WHERE v.id = obd_insight_dismissals.user_vehicle_id AND u.auth_user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_vehicles v JOIN public.users u ON u.id = v.user_id
                  WHERE v.id = obd_insight_dismissals.user_vehicle_id AND u.auth_user_id = auth.uid()));
CREATE INDEX idx_obd_insight_dismissals_vehicle ON public.obd_insight_dismissals(user_vehicle_id);
