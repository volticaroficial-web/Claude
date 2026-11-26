
-- Normalize charging_stations data:
-- 1) Map OCM status values to the app's canonical status vocabulary
UPDATE public.charging_stations SET status = 'available' WHERE status = 'operational';
UPDATE public.charging_stations SET status = 'offline'   WHERE status = 'inactive';

-- 2) Trim whitespace and collapse internal double-spaces in city/state names
UPDATE public.charging_stations
SET city  = regexp_replace(btrim(city),  '\s+', ' ', 'g')
WHERE city IS NOT NULL AND (city <> btrim(city) OR city ~ '  ');

UPDATE public.charging_stations
SET state = regexp_replace(btrim(state), '\s+', ' ', 'g')
WHERE state IS NOT NULL AND (state <> btrim(state) OR state ~ '  ');
