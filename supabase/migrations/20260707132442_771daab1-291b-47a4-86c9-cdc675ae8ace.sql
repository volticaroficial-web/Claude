
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Remove agendamento antigo (idempotente) para permitir re-migrations
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sync-woocommerce-orders') THEN
    PERFORM cron.unschedule('sync-woocommerce-orders');
  END IF;
END $$;

SELECT cron.schedule(
  'sync-woocommerce-orders',
  '*/15 * * * *',
  $cron$
  SELECT net.http_post(
    url := 'https://hub.volticar.com.br/api/public/hooks/sync-woocommerce-orders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFseWVueGpuYXh0cGViYXpxZXdvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA4MDg2ODAsImV4cCI6MjA5NjM4NDY4MH0.WYow7vGlqz3-LQglwzx9feUFZunGVYdLLDtnfrq2CEM'
    ),
    body := '{}'::jsonb
  );
  $cron$
);
