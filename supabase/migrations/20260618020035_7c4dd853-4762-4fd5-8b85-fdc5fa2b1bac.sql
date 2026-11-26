
CREATE TABLE public.external_listings (
  id BIGSERIAL PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'vehica',
  wp_id BIGINT NOT NULL,
  owner_email TEXT NOT NULL,
  owner_wp_user_id BIGINT,
  title TEXT NOT NULL,
  slug TEXT,
  permalink TEXT,
  price NUMERIC(12,2),
  status TEXT NOT NULL DEFAULT 'publish',
  brand TEXT,
  model TEXT,
  year TEXT,
  km INTEGER,
  color TEXT,
  sistema TEXT,
  cidade TEXT,
  thumbnail TEXT,
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  raw_payload JSONB,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source, wp_id)
);

CREATE INDEX external_listings_owner_email_idx ON public.external_listings (lower(owner_email));
CREATE INDEX external_listings_status_idx ON public.external_listings (status);

GRANT SELECT ON public.external_listings TO authenticated;
GRANT ALL ON public.external_listings TO service_role;

ALTER TABLE public.external_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view listings tied to their email"
  ON public.external_listings
  FOR SELECT
  TO authenticated
  USING (
    lower(owner_email) = lower((
      SELECT email FROM public.users WHERE auth_user_id = auth.uid() LIMIT 1
    ))
  );

CREATE TRIGGER external_listings_set_updated_at
  BEFORE UPDATE ON public.external_listings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
