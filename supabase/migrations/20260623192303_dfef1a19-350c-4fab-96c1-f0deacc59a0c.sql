CREATE OR REPLACE FUNCTION public.notify_listing_message_received()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recipient_auth uuid;
  v_sender_auth uuid;
  v_sender_name text;
  v_listing_title text;
  v_body text;
BEGIN
  -- Quem enviou
  SELECT u.auth_user_id, COALESCE(NULLIF(trim(u.name), ''), split_part(u.email, '@', 1), 'Comprador')
    INTO v_sender_auth, v_sender_name
  FROM public.users u
  WHERE u.id = NEW.sender_id;

  -- Título mais confiável para a notificação
  SELECT COALESCE(NULLIF(NEW.listing_title, ''), NULLIF(el.title, ''), 'seu classificado')
    INTO v_listing_title
  FROM public.external_listings el
  WHERE el.wp_id = NEW.listing_id
  LIMIT 1;

  v_listing_title := COALESCE(v_listing_title, NULLIF(NEW.listing_title, ''), 'seu classificado');

  -- 1) Dono do anúncio pelo e-mail importado do classificado
  SELECT u.auth_user_id
    INTO v_recipient_auth
  FROM public.external_listings el
  JOIN public.users u ON lower(u.email) = lower(el.owner_email)
  WHERE el.wp_id = NEW.listing_id
    AND u.auth_user_id IS NOT NULL
  LIMIT 1;

  -- 2) Fallback: mapa manual vendedor WP -> e-mail -> usuário
  IF v_recipient_auth IS NULL AND NEW.vendor_wp_id IS NOT NULL THEN
    SELECT u.auth_user_id
      INTO v_recipient_auth
    FROM public.seller_email_map sm
    JOIN public.users u ON lower(u.email) = lower(sm.email)
    WHERE sm.active = true
      AND sm.wp_user_id = NEW.vendor_wp_id
      AND u.auth_user_id IS NOT NULL
    LIMIT 1;
  END IF;

  -- 3) Fallback: anúncios do mesmo dono WP importado
  IF v_recipient_auth IS NULL AND NEW.vendor_wp_id IS NOT NULL THEN
    SELECT u.auth_user_id
      INTO v_recipient_auth
    FROM public.external_listings el
    JOIN public.users u ON lower(u.email) = lower(el.owner_email)
    WHERE el.owner_wp_user_id = NEW.vendor_wp_id
      AND u.auth_user_id IS NOT NULL
    LIMIT 1;
  END IF;

  -- 4) Fallback: oficina vinculada quando vendor_wp_id representar uma oficina local
  IF v_recipient_auth IS NULL AND NEW.vendor_wp_id IS NOT NULL THEN
    SELECT u.auth_user_id
      INTO v_recipient_auth
    FROM public.workshops w
    JOIN public.users u ON u.id = w.owner_user_id
    WHERE w.id = NEW.vendor_wp_id
      AND u.auth_user_id IS NOT NULL
    LIMIT 1;
  END IF;

  IF v_recipient_auth IS NULL THEN
    RETURN NEW;
  END IF;

  -- Não notifica o próprio remetente
  IF v_sender_auth IS NOT NULL AND v_recipient_auth = v_sender_auth THEN
    RETURN NEW;
  END IF;

  v_body := v_sender_name || ': ' || left(COALESCE(NEW.content, ''), 140);

  INSERT INTO public.user_notifications (user_id, actor_id, type, title, body, link)
  VALUES (
    v_recipient_auth,
    v_sender_auth,
    'listing_message',
    '💬 Nova mensagem sobre: ' || left(v_listing_title, 70),
    v_body,
    '/mensagens'
  );

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.notify_listing_message_received() FROM public, anon;

DROP TRIGGER IF EXISTS trg_notify_listing_message_received ON public.listing_messages;
CREATE TRIGGER trg_notify_listing_message_received
  AFTER INSERT ON public.listing_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_listing_message_received();