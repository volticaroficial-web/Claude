CREATE TABLE public.vehica_cache (
  key text PRIMARY KEY,
  data jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.vehica_cache TO service_role;
ALTER TABLE public.vehica_cache ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.vehica_seller_phones (
  wp_user_id integer PRIMARY KEY,
  phone text,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  last_error text
);
GRANT ALL ON public.vehica_seller_phones TO service_role;
ALTER TABLE public.vehica_seller_phones ENABLE ROW LEVEL SECURITY;