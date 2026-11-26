
-- 1. Coluna de controle
ALTER TABLE public.user_notifications
  ADD COLUMN IF NOT EXISTS push_sent_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_user_notifications_push_pending
  ON public.user_notifications(created_at)
  WHERE push_sent_at IS NULL;

-- 2. Função que dispara o push via pg_net
CREATE OR REPLACE FUNCTION public.dispatch_user_notification_push()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, net
AS $$
DECLARE
  v_url TEXT := 'https://repo-pal-extract.lovable.app/api/public/hooks/dispatch-notification-push';
BEGIN
  -- Best-effort: se net.http_post falhar, não bloqueia o insert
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
$$;

-- 3. Trigger
DROP TRIGGER IF EXISTS trg_dispatch_user_notification_push ON public.user_notifications;
CREATE TRIGGER trg_dispatch_user_notification_push
  AFTER INSERT ON public.user_notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.dispatch_user_notification_push();
