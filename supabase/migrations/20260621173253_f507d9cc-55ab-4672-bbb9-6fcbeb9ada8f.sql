CREATE OR REPLACE FUNCTION public.dispatch_user_notification_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'net'
AS $function$
DECLARE
  v_url TEXT := 'https://hub.volticar.com.br/api/public/hooks/dispatch-notification-push';
BEGIN
  BEGIN
    PERFORM net.http_post(
      url := v_url,
      headers := jsonb_build_object('content-type', 'application/json'),
      body := jsonb_build_object('notification_id', NEW.id)
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'dispatch_user_notification_push falhou: %', SQLERRM;
  END;
  RETURN NEW;
END;
$function$;