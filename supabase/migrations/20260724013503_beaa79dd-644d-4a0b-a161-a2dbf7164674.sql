CREATE OR REPLACE FUNCTION public.notify_listing_message_received()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_recipient_auth uuid;
  v_sender_auth uuid;
  v_sender_name text;
  v_sender_email text;
  v_listing_title text;
  v_body text;
  v_is_sender_vendor boolean := false;
  v_buyer_app_id integer;
BEGIN
  -- Quem enviou
  SELECT u.auth_user_id,
         u.email,
         COALESCE(NULLIF(trim(u.name), ''), split_part(u.email, '@', 1), 'Comprador')
    INTO v_sender_auth, v_sender_email, v_sender_name
  FROM public.users u
  WHERE u.id = NEW.sender_id;

  -- Título mais confiável para a notificação
  SELECT COALESCE(NULLIF(NEW.listing_title, ''), NULLIF(el.title, ''), 'seu classificado')
    INTO v_listing_title
  FROM public.external_listings el
  WHERE el.wp_id = NEW.listing_id
  LIMIT 1;

  v_listing_title := COALESCE(v_listing_title, NULLIF(NEW.listing_title, ''), 'seu classificado');

  -- Detecta se o remetente é o vendedor/dono do anúncio.
  SELECT EXISTS (
    SELECT 1
    FROM public.external_listings el
    WHERE el.wp_id = NEW.listing_id
      AND (
        (v_sender_email IS NOT NULL AND lower(el.owner_email) = lower(v_sender_email))
        OR (NEW.vendor_wp_id IS NOT NULL AND el.owner_wp_user_id = NEW.vendor_wp_id
            AND v_sender_email IS NOT NULL AND lower(el.owner_email) = lower(v_sender_email))
      )
  )
  OR EXISTS (
    SELECT 1
    FROM public.seller_email_map sm
    WHERE sm.active = true
      AND sm.wp_user_id = NEW.vendor_wp_id
      AND v_sender_email IS NOT NULL
      AND lower(sm.email) = lower(v_sender_email)
  )
  OR EXISTS (
    SELECT 1
    FROM public.workshops w
    JOIN public.users u ON u.id = w.owner_user_id
    WHERE NEW.vendor_wp_id IS NOT NULL
      AND w.id = NEW.vendor_wp_id
      AND u.id = NEW.sender_id
  )
  INTO v_is_sender_vendor;

  IF v_is_sender_vendor THEN
    -- Vendedor respondendo no chat contínuo: envia ao comprador original/participante.
    SELECT lm.sender_id
      INTO v_buyer_app_id
    FROM public.listing_messages lm
    JOIN public.users u ON u.id = lm.sender_id
    WHERE lm.listing_id = NEW.listing_id
      AND lm.id <> NEW.id
      AND lm.sender_id <> NEW.sender_id
      AND NOT EXISTS (
        SELECT 1
        FROM public.external_listings el
        WHERE el.wp_id = lm.listing_id
          AND u.email IS NOT NULL
          AND lower(el.owner_email) = lower(u.email)
      )
    ORDER BY lm.created_at ASC
    LIMIT 1;

    IF v_buyer_app_id IS NOT NULL THEN
      SELECT u.auth_user_id
        INTO v_recipient_auth
      FROM public.users u
      WHERE u.id = v_buyer_app_id
        AND u.auth_user_id IS NOT NULL
      LIMIT 1;
    END IF;
  ELSE
    -- Comprador escrevendo: envia ao vendedor/dono do anúncio.
    SELECT u.auth_user_id
      INTO v_recipient_auth
    FROM public.external_listings el
    JOIN public.users u ON lower(u.email) = lower(el.owner_email)
    WHERE el.wp_id = NEW.listing_id
      AND u.auth_user_id IS NOT NULL
    LIMIT 1;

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

    IF v_recipient_auth IS NULL AND NEW.vendor_wp_id IS NOT NULL THEN
      SELECT u.auth_user_id
        INTO v_recipient_auth
      FROM public.external_listings el
      JOIN public.users u ON lower(u.email) = lower(el.owner_email)
      WHERE el.owner_wp_user_id = NEW.vendor_wp_id
        AND u.auth_user_id IS NOT NULL
      LIMIT 1;
    END IF;

    IF v_recipient_auth IS NULL AND NEW.vendor_wp_id IS NOT NULL THEN
      SELECT u.auth_user_id
        INTO v_recipient_auth
      FROM public.workshops w
      JOIN public.users u ON u.id = w.owner_user_id
      WHERE w.id = NEW.vendor_wp_id
        AND u.auth_user_id IS NOT NULL
      LIMIT 1;
    END IF;
  END IF;

  IF v_recipient_auth IS NULL THEN
    RETURN NEW;
  END IF;

  -- Não notifica o próprio remetente.
  IF v_sender_auth IS NOT NULL AND v_recipient_auth = v_sender_auth THEN
    RETURN NEW;
  END IF;

  v_body := v_sender_name || ': ' || left(COALESCE(NEW.content, ''), 140);

  INSERT INTO public.user_notifications (user_id, actor_id, type, title, body, link)
  VALUES (
    v_recipient_auth,
    v_sender_auth,
    CASE WHEN v_is_sender_vendor THEN 'listing_reply' ELSE 'listing_message' END,
    CASE WHEN v_is_sender_vendor
      THEN '💬 Resposta sobre: ' || left(v_listing_title, 70)
      ELSE '💬 Nova mensagem sobre: ' || left(v_listing_title, 70)
    END,
    v_body,
    '/mensagens'
  );

  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.notify_listing_message_received() FROM PUBLIC, anon, authenticated;