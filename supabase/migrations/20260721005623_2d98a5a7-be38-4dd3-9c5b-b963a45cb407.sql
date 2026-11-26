
-- Reagenda job diário (04:00) que atualiza external_listings.owner_email a partir do WordPress.
DO $$
BEGIN
  PERFORM cron.unschedule('sync-volticar-emails-daily');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'sync-volticar-emails-daily',
  '0 4 * * *',
  $cron$
  SELECT net.http_post(
    url := 'https://hub.volticar.com.br/api/public/sync/volticar-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-hook-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_hook_secret' LIMIT 1)
    ),
    body := '{}'::jsonb
  );
  $cron$
);

-- Dispara uma vez agora para popular imediatamente
SELECT net.http_post(
  url := 'https://hub.volticar.com.br/api/public/sync/volticar-emails',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-hook-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_hook_secret' LIMIT 1)
  ),
  body := '{}'::jsonb
);
