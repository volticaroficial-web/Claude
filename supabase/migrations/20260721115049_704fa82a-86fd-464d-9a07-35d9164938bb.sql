-- Garante que o job de processamento de push campaigns exista e chame o endpoint correto
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-push-campaigns') THEN
    PERFORM cron.unschedule('process-push-campaigns');
  END IF;

  PERFORM cron.schedule(
    'process-push-campaigns',
    '* * * * *',
    $cron$
      SELECT net.http_post(
        url := 'https://hub.volticar.com.br/api/public/hooks/process-push-campaigns',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-hook-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_hook_secret' LIMIT 1)
        ),
        body := '{}'::jsonb
      )
    $cron$
  );
END
$$;