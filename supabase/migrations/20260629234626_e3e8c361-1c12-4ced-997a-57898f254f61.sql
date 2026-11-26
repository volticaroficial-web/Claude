
CREATE TABLE public.obd_user_hv_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_vehicle_id integer NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  opt_in_community boolean NOT NULL DEFAULT false,
  opted_in_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_vehicle_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_user_hv_settings TO authenticated;
GRANT ALL ON public.obd_user_hv_settings TO service_role;

ALTER TABLE public.obd_user_hv_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages HV settings"
ON public.obd_user_hv_settings FOR ALL
TO authenticated
USING (
  user_vehicle_id IN (
    SELECT v.id FROM public.user_vehicles v
    JOIN public.users u ON u.id = v.user_id
    WHERE u.auth_user_id = auth.uid()
  )
)
WITH CHECK (
  user_vehicle_id IN (
    SELECT v.id FROM public.user_vehicles v
    JOIN public.users u ON u.id = v.user_id
    WHERE u.auth_user_id = auth.uid()
  )
);

CREATE TRIGGER trg_obd_hv_settings_updated
BEFORE UPDATE ON public.obd_user_hv_settings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.obd_hv_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_vehicle_id integer NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  brand text,
  cmd text NOT NULL,
  label text NOT NULL,
  reported_value numeric,
  expected_value numeric,
  unit text,
  tier text NOT NULL CHECK (tier IN ('official','community')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_hv_feedback TO authenticated;
GRANT ALL ON public.obd_hv_feedback TO service_role;

ALTER TABLE public.obd_hv_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages HV feedback"
ON public.obd_hv_feedback FOR ALL
TO authenticated
USING (
  user_vehicle_id IN (
    SELECT v.id FROM public.user_vehicles v
    JOIN public.users u ON u.id = v.user_id
    WHERE u.auth_user_id = auth.uid()
  )
)
WITH CHECK (
  user_vehicle_id IN (
    SELECT v.id FROM public.user_vehicles v
    JOIN public.users u ON u.id = v.user_id
    WHERE u.auth_user_id = auth.uid()
  )
);

CREATE INDEX idx_obd_hv_feedback_brand ON public.obd_hv_feedback(brand, cmd);
