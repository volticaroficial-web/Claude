CREATE TABLE public.saved_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  origin_label text NOT NULL,
  origin_lat double precision NOT NULL,
  origin_lng double precision NOT NULL,
  dest_label text NOT NULL,
  dest_lat double precision NOT NULL,
  dest_lng double precision NOT NULL,
  distance_km numeric,
  duration_min numeric,
  stops jsonb NOT NULL DEFAULT '[]'::jsonb,
  energy_kwh numeric,
  energy_cost numeric,
  toll_cost numeric,
  is_favorite boolean NOT NULL DEFAULT false,
  params jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_routes TO authenticated;
GRANT ALL ON public.saved_routes TO service_role;
ALTER TABLE public.saved_routes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own routes" ON public.saved_routes FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX saved_routes_user_idx ON public.saved_routes (user_id, is_favorite DESC, created_at DESC);
CREATE TRIGGER trg_saved_routes_updated BEFORE UPDATE ON public.saved_routes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.toll_plazas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  highway text,
  km numeric,
  concessionaire text,
  state text,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  fare_car numeric,
  fare_reference_date date,
  source text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.toll_plazas TO anon;
GRANT SELECT ON public.toll_plazas TO authenticated;
GRANT ALL ON public.toll_plazas TO service_role;
ALTER TABLE public.toll_plazas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "toll plazas public read" ON public.toll_plazas FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "toll plazas admin write" ON public.toll_plazas FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX toll_plazas_geo_idx ON public.toll_plazas (lat, lng);
CREATE TRIGGER trg_toll_plazas_updated BEFORE UPDATE ON public.toll_plazas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();