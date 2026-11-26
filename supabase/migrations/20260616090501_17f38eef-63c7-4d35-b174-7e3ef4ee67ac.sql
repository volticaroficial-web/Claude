
CREATE TABLE public.vehicle_manuals (
  id BIGSERIAL PRIMARY KEY,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  version TEXT,
  year INTEGER,
  manual_url TEXT,
  pdf_url TEXT,
  title TEXT,
  source TEXT,
  not_found BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX vehicle_manuals_lookup ON public.vehicle_manuals (lower(brand), lower(model), lower(coalesce(version,'')), coalesce(year,0));
GRANT SELECT ON public.vehicle_manuals TO anon, authenticated;
GRANT ALL ON public.vehicle_manuals TO service_role;
ALTER TABLE public.vehicle_manuals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read manuals" ON public.vehicle_manuals FOR SELECT USING (true);
