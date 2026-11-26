CREATE TABLE public.ev_specs_cache (
  cache_key TEXT PRIMARY KEY,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER,
  specs JSONB NOT NULL,
  source TEXT NOT NULL DEFAULT 'ai',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ev_specs_cache TO anon, authenticated;
GRANT ALL ON public.ev_specs_cache TO service_role;
ALTER TABLE public.ev_specs_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read ev specs cache" ON public.ev_specs_cache FOR SELECT USING (true);