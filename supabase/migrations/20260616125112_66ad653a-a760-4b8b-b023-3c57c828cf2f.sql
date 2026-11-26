
DROP INDEX IF EXISTS public.charging_stations_source_external_id_uidx;

CREATE UNIQUE INDEX charging_stations_source_external_id_uidx
  ON public.charging_stations (source, external_id);
