CREATE TABLE public.carregados_sync_tiles (
  id bigserial PRIMARY KEY,
  north double precision NOT NULL,
  south double precision NOT NULL,
  east double precision NOT NULL,
  west double precision NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  cycle integer NOT NULL DEFAULT 1,
  last_total integer,
  last_scanned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (north, south, east, west)
);
GRANT SELECT ON public.carregados_sync_tiles TO authenticated;
GRANT ALL ON public.carregados_sync_tiles TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.carregados_sync_tiles_id_seq TO service_role;
ALTER TABLE public.carregados_sync_tiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read carregados tiles" ON public.carregados_sync_tiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX carregados_sync_tiles_status_idx ON public.carregados_sync_tiles (status, id);