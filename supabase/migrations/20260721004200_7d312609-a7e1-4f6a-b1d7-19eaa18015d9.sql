
-- 1. Create vault secret (idempotent)
DO $$
DECLARE v_exists uuid;
BEGIN
  SELECT id INTO v_exists FROM vault.secrets WHERE name = 'internal_hook_secret';
  IF v_exists IS NULL THEN
    PERFORM vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'internal_hook_secret');
  END IF;
END $$;

-- 2. Verifier callable by service_role only (used by the app via supabaseAdmin)
CREATE OR REPLACE FUNCTION public.verify_internal_hook_secret(_secret text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public, vault
AS $$
  SELECT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'internal_hook_secret'
      AND decrypted_secret = _secret
  );
$$;

REVOKE ALL ON FUNCTION public.verify_internal_hook_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_internal_hook_secret(text) TO service_role;

-- 3. Update dispatch_user_notification_push trigger to include x-hook-secret
CREATE OR REPLACE FUNCTION public.dispatch_user_notification_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, net, vault
AS $function$
DECLARE
  v_url TEXT := 'https://hub.volticar.com.br/api/public/hooks/dispatch-notification-push';
  v_secret TEXT;
BEGIN
  BEGIN
    SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'internal_hook_secret' LIMIT 1;
    PERFORM net.http_post(
      url := v_url,
      headers := jsonb_build_object(
        'content-type', 'application/json',
        'x-hook-secret', COALESCE(v_secret, '')
      ),
      body := jsonb_build_object('notification_id', NEW.id)
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'dispatch_user_notification_push falhou: %', SQLERRM;
  END;
  RETURN NEW;
END;
$function$;

-- 4. Reschedule the 3 pg_cron jobs to send x-hook-secret from vault
DO $$
DECLARE v_secret TEXT;
BEGIN
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'internal_hook_secret' LIMIT 1;

  PERFORM cron.unschedule('welcome-scan-30min');
  PERFORM cron.schedule('welcome-scan-30min', '*/30 * * * *', format($f$
    SELECT net.http_post(
      url:='https://project--82e4df63-6944-4384-b5a0-d412e1751186.lovable.app/api/public/hooks/welcome-scan',
      headers:=%L::jsonb,
      body:='{}'::jsonb) as req
  $f$, jsonb_build_object('Content-Type','application/json','x-hook-secret',v_secret)::text));

  PERFORM cron.unschedule('vehicle-anniversary-daily');
  PERFORM cron.schedule('vehicle-anniversary-daily', '0 12 * * *', format($f$
    SELECT net.http_post(
      url:='https://project--82e4df63-6944-4384-b5a0-d412e1751186.lovable.app/api/public/hooks/vehicle-anniversary-scan',
      headers:=%L::jsonb,
      body:='{}'::jsonb) as req
  $f$, jsonb_build_object('Content-Type','application/json','x-hook-secret',v_secret)::text));

  PERFORM cron.unschedule('workshop-expiry-daily');
  PERFORM cron.schedule('workshop-expiry-daily', '0 11 * * *', format($f$
    SELECT net.http_post(
      url:='https://project--82e4df63-6944-4384-b5a0-d412e1751186.lovable.app/api/public/hooks/workshop-expiry-scan',
      headers:=%L::jsonb,
      body:='{}'::jsonb) as req
  $f$, jsonb_build_object('Content-Type','application/json','x-hook-secret',v_secret)::text));
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'reschedule falhou: %', SQLERRM;
END $$;
