SELECT net.http_post(
  url := 'https://hub.volticar.com.br/api/public/sync/volticar-emails',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-hook-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_hook_secret' LIMIT 1)
  ),
  body := '{}'::jsonb,
  timeout_milliseconds := 120000
) as request_id;