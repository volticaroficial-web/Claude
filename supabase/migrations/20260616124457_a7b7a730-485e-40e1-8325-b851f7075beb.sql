
ALTER TABLE public.charging_stations
  ADD COLUMN IF NOT EXISTS source text,
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS last_synced_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_verified_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS charging_stations_source_external_id_uidx
  ON public.charging_stations (source, external_id)
  WHERE source IS NOT NULL AND external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS charging_stations_last_synced_at_idx
  ON public.charging_stations (last_synced_at);

CREATE INDEX IF NOT EXISTS charging_stations_lat_lng_idx
  ON public.charging_stations (lat, lng);
