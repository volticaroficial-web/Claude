
SELECT cron.unschedule('maintenance-due-scan') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname='maintenance-due-scan');
SELECT cron.schedule(
  'maintenance-due-scan',
  '0 12 * * *',
  $$SELECT net.http_post(
    url := 'https://hub.volticar.com.br/api/public/hooks/maintenance-due-scan',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{}'::jsonb
  );$$
);
