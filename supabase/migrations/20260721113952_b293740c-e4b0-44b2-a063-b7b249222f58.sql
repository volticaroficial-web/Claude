
-- 1. Corrigir URL do dispatcher de e-mails para o projeto atual
CREATE OR REPLACE FUNCTION public.email_queue_dispatch()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pgmq.q_auth_emails)
     AND NOT EXISTS (SELECT 1 FROM pgmq.q_transactional_emails) THEN
    BEGIN
      PERFORM pg_catalog.pg_advisory_xact_lock(7700000000000001);
      IF EXISTS (SELECT 1 FROM pgmq.q_auth_emails)
         OR EXISTS (SELECT 1 FROM pgmq.q_transactional_emails) THEN
        RETURN;
      END IF;
      PERFORM cron.unschedule('process-email-queue');
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'email_queue_dispatch: cron unschedule failed: %', SQLERRM;
    END;
    RETURN;
  END IF;

  IF (SELECT retry_after_until FROM public.email_send_state WHERE id = 1) > now() THEN
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := 'https://hub.volticar.com.br/lovable/email/queue/process',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Lovable-Context', 'cron',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key'
      )
    ),
    body := '{}'::jsonb
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.email_queue_wake()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(7700000000000001);
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-email-queue') THEN
    BEGIN
      PERFORM cron.schedule('process-email-queue', '5 seconds', $cron$ SELECT public.email_queue_dispatch(); $cron$);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'email_queue_wake: cron schedule failed: %', SQLERRM;
    END;
  END IF;

  BEGIN
    PERFORM net.http_post(
      url := 'https://hub.volticar.com.br/lovable/email/queue/process',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Lovable-Context', 'cron',
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key'
        )
      ),
      body := '{}'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'email_queue_wake failed (enqueue preserved): %', SQLERRM;
  RETURN NULL;
END;
$function$;

-- Garantir estado padrão
INSERT INTO public.email_send_state (id, batch_size, send_delay_ms, auth_email_ttl_minutes, transactional_email_ttl_minutes, updated_at)
VALUES (1, 10, 200, 15, 60, now())
ON CONFLICT (id) DO NOTHING;

-- 2. Trigger de push notification para novos classificados
CREATE OR REPLACE FUNCTION public.notify_new_listing_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, net, vault
AS $$
DECLARE
  v_url text := 'https://hub.volticar.com.br/api/public/hooks/dispatch-notification-push';
  v_secret text;
  v_title text;
  v_price text;
BEGIN
  -- Só dispara para anúncios ativos/publicados
  IF lower(coalesce(NEW.status,'')) NOT IN ('publish','published','active','available','disponivel') THEN
    RETURN NEW;
  END IF;

  -- No UPDATE, só se acabou de mudar para publicado
  IF TG_OP = 'UPDATE' THEN
    IF lower(coalesce(OLD.status,'')) IN ('publish','published','active','available','disponivel') THEN
      RETURN NEW;
    END IF;
  END IF;

  v_title := COALESCE(NULLIF(NEW.title,''), 'Novo anúncio');
  v_price := CASE WHEN NEW.price IS NOT NULL AND NEW.price > 0
                  THEN ' — R$ ' || to_char(NEW.price, 'FM999G999G999')
                  ELSE '' END;

  BEGIN
    SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'internal_hook_secret' LIMIT 1;
    PERFORM net.http_post(
      url := v_url,
      headers := jsonb_build_object(
        'content-type', 'application/json',
        'x-hook-secret', COALESCE(v_secret, '')
      ),
      body := jsonb_build_object(
        'audience', jsonb_build_object('audience','all'),
        'title', '🚗 Novo classificado',
        'body', left(v_title, 80) || v_price,
        'link', COALESCE(NEW.permalink, '/classificados/' || NEW.wp_id::text),
        'exclude_email', NEW.owner_email
      )
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_new_listing_push falhou: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_new_listing_push ON public.external_listings;
CREATE TRIGGER trg_notify_new_listing_push
AFTER INSERT OR UPDATE OF status ON public.external_listings
FOR EACH ROW EXECUTE FUNCTION public.notify_new_listing_push();
