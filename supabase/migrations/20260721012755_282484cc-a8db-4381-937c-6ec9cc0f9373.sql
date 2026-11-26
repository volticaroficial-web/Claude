-- Agenda backfill do Mercado Pago a cada 10 minutos para garantir que
-- todo pagamento aprovado apareça no admin/dashboard/financeiro mesmo
-- que o webhook do MP falhe ou não seja entregue.
DO $$
DECLARE v_secret text;
BEGIN
  SELECT decrypted_secret INTO v_secret
  FROM vault.decrypted_secrets WHERE name = 'MP_WEBHOOK_SECRET' LIMIT 1;

  IF v_secret IS NULL THEN
    RAISE NOTICE 'MP_WEBHOOK_SECRET ausente no vault; cron não agendado';
    RETURN;
  END IF;

  -- Remove versão antiga se existir
  BEGIN PERFORM cron.unschedule('mp-backfill-10min'); EXCEPTION WHEN OTHERS THEN NULL; END;

  PERFORM cron.schedule(
    'mp-backfill-10min',
    '*/10 * * * *',
    format($cron$
      SELECT net.http_get(
        url := 'https://hub.volticar.com.br/api/public/mp/backfill?token=%s&limit=50'
      );
    $cron$, v_secret)
  );
END $$;