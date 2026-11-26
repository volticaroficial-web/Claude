
-- Quote photos: anexos enviados pelo cliente ou pela oficina
CREATE TABLE public.quote_photos (
  id BIGSERIAL PRIMARY KEY,
  quote_id BIGINT NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  uploaded_by_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  uploaded_by_role TEXT NOT NULL CHECK (uploaded_by_role IN ('client','workshop')),
  storage_path TEXT NOT NULL,
  mime_type TEXT,
  size_bytes INTEGER,
  caption TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX quote_photos_quote_idx ON public.quote_photos(quote_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quote_photos TO authenticated;
GRANT ALL ON public.quote_photos TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.quote_photos_id_seq TO authenticated, service_role;

ALTER TABLE public.quote_photos ENABLE ROW LEVEL SECURITY;

-- Service role bypass via grants; explicit deny by default
CREATE POLICY "deny all to anon" ON public.quote_photos FOR ALL TO anon USING (false) WITH CHECK (false);
CREATE POLICY "authenticated noop" ON public.quote_photos FOR SELECT TO authenticated USING (false);
-- (All real access goes through server functions using service_role.)

-- Add status / acknowledgement columns to quotes
ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS received_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS in_preparation_at TIMESTAMPTZ;
