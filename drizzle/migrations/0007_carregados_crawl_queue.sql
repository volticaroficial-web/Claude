CREATE TABLE public.carregados_crawl_queue (
  id bigserial PRIMARY KEY,
  url text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  attempts int NOT NULL DEFAULT 0,
  http_status int,
  error_message text,
  station_id bigint,
  extracted_payload jsonb,
  last_attempt_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX carregados_queue_status_idx ON public.carregados_crawl_queue(status, id);
GRANT SELECT ON public.carregados_crawl_queue TO authenticated;
GRANT ALL ON public.carregados_crawl_queue TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.carregados_crawl_queue_id_seq TO service_role;
ALTER TABLE public.carregados_crawl_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read carregados queue" ON public.carregados_crawl_queue FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));