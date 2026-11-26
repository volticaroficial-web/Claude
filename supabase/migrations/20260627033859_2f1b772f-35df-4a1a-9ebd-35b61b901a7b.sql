CREATE TABLE public.obd_custom_pids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vehicle_id integer REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  command text NOT NULL CHECK (command ~ '^22[0-9A-F]{4}$'),
  formula_expr text NOT NULL CHECK (length(formula_expr) BETWEEN 1 AND 80 AND formula_expr ~ '^[A-H0-9.+\-*/() ]+$'),
  unit text NOT NULL DEFAULT '' CHECK (length(unit) <= 16),
  range_min numeric NOT NULL,
  range_max numeric NOT NULL,
  bytes_expected integer NOT NULL DEFAULT 4 CHECK (bytes_expected BETWEEN 1 AND 16),
  active boolean NOT NULL DEFAULT true,
  source_note text CHECK (source_note IS NULL OR length(source_note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (range_max > range_min)
);

CREATE INDEX obd_custom_pids_user_idx ON public.obd_custom_pids(user_id, active);
CREATE INDEX obd_custom_pids_vehicle_idx ON public.obd_custom_pids(vehicle_id) WHERE vehicle_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_custom_pids TO authenticated;
GRANT ALL ON public.obd_custom_pids TO service_role;

ALTER TABLE public.obd_custom_pids ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users manage own custom pids"
  ON public.obd_custom_pids FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE TRIGGER trg_obd_custom_pids_updated
  BEFORE UPDATE ON public.obd_custom_pids
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();