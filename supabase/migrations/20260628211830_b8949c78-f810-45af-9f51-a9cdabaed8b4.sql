CREATE TABLE public.obd_layouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vehicle_id bigint NOT NULL,
  layout jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, vehicle_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_layouts TO authenticated;
GRANT ALL ON public.obd_layouts TO service_role;

ALTER TABLE public.obd_layouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "obd_layouts_select_own"
  ON public.obd_layouts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "obd_layouts_insert_own"
  ON public.obd_layouts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "obd_layouts_update_own"
  ON public.obd_layouts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "obd_layouts_delete_own"
  ON public.obd_layouts FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TRIGGER obd_layouts_set_updated_at
  BEFORE UPDATE ON public.obd_layouts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX obd_layouts_user_vehicle_idx ON public.obd_layouts (user_id, vehicle_id);