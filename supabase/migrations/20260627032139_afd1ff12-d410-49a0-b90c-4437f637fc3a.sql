
CREATE TABLE public.vin_lookups (
  vin TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  make TEXT,
  model TEXT,
  version TEXT,
  year_model INTEGER,
  year_fab INTEGER,
  color TEXT,
  fuel TEXT,
  plate TEXT,
  engine_number TEXT,
  displacement_cc INTEGER,
  power_hp INTEGER,
  segment TEXT,
  city TEXT,
  uf TEXT,
  country TEXT,
  raw JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT ALL ON public.vin_lookups TO service_role;

ALTER TABLE public.vin_lookups ENABLE ROW LEVEL SECURITY;

-- Acesso só via server function (service_role). Nenhuma policy para anon/authenticated:
-- a tabela contém placa, que é PII. O server fn `lookupVinFull` faz a autorização.
