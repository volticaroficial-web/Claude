
UPDATE public.charging_stations
SET city = COALESCE(NULLIF(
  initcap(regexp_replace(regexp_replace(trim(city), '\s*[-–]\s*[A-Za-z]{2}\s*$', '', 'g'), '\s+', ' ', 'g')),
  ''), 'Não informada')
WHERE city IS NOT NULL;

UPDATE public.charging_stations
SET state = COALESCE(NULLIF(initcap(regexp_replace(trim(state), '\s+', ' ', 'g')), ''), 'BR')
WHERE state IS NOT NULL;

UPDATE public.charging_stations
SET state = 'BR'
WHERE state IS NULL OR state = '';
