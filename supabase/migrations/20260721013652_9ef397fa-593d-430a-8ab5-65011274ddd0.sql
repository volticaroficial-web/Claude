-- Reconcile Mercado Pago payments every 10 minutes and sync WooCommerce orders every 15 minutes
DO $$
DECLARE v_secret text;
BEGIN
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'internal_hook_secret' LIMIT 1;
  IF v_secret IS NULL THEN
    RAISE EXCEPTION 'internal_hook_secret não encontrado no vault';
  END IF;

  -- Cancela jobs antigos se existirem
  PERFORM cron.unschedule(jobname) FROM cron.job
    WHERE jobname IN ('mp-reconcile-10min','sync-woocommerce-15min');

  -- MP reconcile a cada 10 minutos
  PERFORM cron.schedule(
    'mp-reconcile-10min',
    '*/10 * * * *',
    format($job$
      SELECT net.http_post(
        url := 'https://hub.volticar.com.br/api/public/cron/mp-reconcile',
        headers := jsonb_build_object('content-type','application/json','x-hook-secret', %L),
        body := '{}'::jsonb
      );
    $job$, v_secret)
  );

  -- Sync WooCommerce orders a cada 15 minutos (traz vendas novas para tabela payments)
  PERFORM cron.schedule(
    'sync-woocommerce-15min',
    '*/15 * * * *',
    format($job$
      SELECT net.http_post(
        url := 'https://hub.volticar.com.br/api/public/sync/woocommerce',
        headers := jsonb_build_object('content-type','application/json','x-hook-secret', %L),
        body := '{}'::jsonb
      );
    $job$, v_secret)
  );
END $$;