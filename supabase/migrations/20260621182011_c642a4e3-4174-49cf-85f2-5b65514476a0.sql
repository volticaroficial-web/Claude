
CREATE OR REPLACE FUNCTION public.notify_chat_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recipient_app_id int;
  v_recipient_auth uuid;
  v_sender_auth uuid;
  v_sender_name text;
  v_listing_title text;
BEGIN
  SELECT
    CASE WHEN t.user1_id = NEW.sender_id THEN t.user2_id ELSE t.user1_id END,
    t.listing_title
  INTO v_recipient_app_id, v_listing_title
  FROM public.chat_threads t WHERE t.id = NEW.thread_id;

  IF v_recipient_app_id IS NULL THEN RETURN NEW; END IF;

  SELECT auth_user_id INTO v_recipient_auth FROM public.users WHERE id = v_recipient_app_id;
  IF v_recipient_auth IS NULL THEN RETURN NEW; END IF;

  SELECT auth_user_id, COALESCE(name, split_part(email,'@',1), 'Alguém')
  INTO v_sender_auth, v_sender_name
  FROM public.users WHERE id = NEW.sender_id;

  INSERT INTO public.user_notifications (user_id, actor_id, type, title, body, link)
  VALUES (
    v_recipient_auth,
    v_sender_auth,
    'chat_message',
    CASE WHEN v_listing_title IS NOT NULL
         THEN '💬 Mensagem sobre: ' || left(v_listing_title, 60)
         ELSE '💬 Nova mensagem de ' || v_sender_name END,
    v_sender_name || ': ' || left(NEW.content, 140),
    '/mensagens'
  );
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.notify_chat_message() FROM public, anon;

DROP TRIGGER IF EXISTS trg_notify_chat_message ON public.chat_messages;
CREATE TRIGGER trg_notify_chat_message
AFTER INSERT ON public.chat_messages
FOR EACH ROW EXECUTE FUNCTION public.notify_chat_message();
