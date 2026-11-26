
-- 1. Colunas de conversa
ALTER TABLE public.listing_messages
  ADD COLUMN IF NOT EXISTS conversation_id uuid,
  ADD COLUMN IF NOT EXISTS buyer_id integer,
  ADD COLUMN IF NOT EXISTS recipient_id integer,
  ADD COLUMN IF NOT EXISTS sender_auth_id uuid;

-- helper: o remetente da mensagem é vendedor do anúncio?
CREATE OR REPLACE FUNCTION public.lm_sender_is_vendor(_sender_id integer, _listing_id integer, _vendor_wp_id integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH s AS (SELECT lower(email) AS email, id FROM public.users WHERE id = _sender_id)
  SELECT EXISTS (
    SELECT 1 FROM public.external_listings el, s
    WHERE el.wp_id = _listing_id AND s.email IS NOT NULL AND lower(el.owner_email) = s.email
  ) OR EXISTS (
    SELECT 1 FROM public.seller_email_map sm, s
    WHERE sm.active AND sm.wp_user_id = _vendor_wp_id AND s.email IS NOT NULL AND lower(sm.email) = s.email
  ) OR EXISTS (
    SELECT 1 FROM public.workshops w, s
    WHERE w.id = _vendor_wp_id AND w.owner_user_id = s.id
  );
$$;

-- 2. Backfill
WITH flagged AS (
  SELECT m.id, m.listing_id, m.sender_id, m.created_at,
         public.lm_sender_is_vendor(m.sender_id, m.listing_id, m.vendor_wp_id) AS is_vendor
  FROM public.listing_messages m
),
first_buyer AS (
  SELECT DISTINCT ON (listing_id) listing_id, sender_id AS buyer_id
  FROM flagged WHERE NOT is_vendor
  ORDER BY listing_id, created_at ASC, id ASC
)
UPDATE public.listing_messages m
SET buyer_id = CASE WHEN f.is_vendor THEN fb.buyer_id ELSE m.sender_id END
FROM flagged f LEFT JOIN first_buyer fb ON fb.listing_id = f.listing_id
WHERE f.id = m.id AND m.buyer_id IS NULL;

UPDATE public.listing_messages m
SET conversation_id = md5('lm:' || m.listing_id::text || ':' || COALESCE(m.buyer_id, m.sender_id)::text)::uuid
WHERE m.conversation_id IS NULL;

UPDATE public.listing_messages m
SET sender_auth_id = u.auth_user_id
FROM public.users u
WHERE u.id = m.sender_id AND m.sender_auth_id IS NULL;

-- destinatário: vendedor -> comprador; comprador -> dono do anúncio (quando existir conta)
UPDATE public.listing_messages m
SET recipient_id = CASE
  WHEN public.lm_sender_is_vendor(m.sender_id, m.listing_id, m.vendor_wp_id) THEN m.buyer_id
  ELSE (
    SELECT u.id FROM public.external_listings el
    JOIN public.users u ON lower(u.email) = lower(el.owner_email)
    WHERE el.wp_id = m.listing_id LIMIT 1
  )
END
WHERE m.recipient_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_lm_conversation ON public.listing_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_lm_recipient ON public.listing_messages(recipient_id);
CREATE INDEX IF NOT EXISTS idx_lm_buyer ON public.listing_messages(listing_id, buyer_id);

-- 3. Preenchimento automático em novas mensagens (banco é a fonte de verdade)
CREATE OR REPLACE FUNCTION public.listing_message_fill_conversation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_is_vendor boolean;
  v_buyer integer;
  v_owner integer;
BEGIN
  SELECT auth_user_id INTO NEW.sender_auth_id FROM public.users WHERE id = NEW.sender_id;
  v_is_vendor := public.lm_sender_is_vendor(NEW.sender_id, NEW.listing_id, NEW.vendor_wp_id);

  IF NEW.buyer_id IS NULL THEN
    IF v_is_vendor THEN
      SELECT m.buyer_id INTO v_buyer
      FROM public.listing_messages m
      WHERE m.listing_id = NEW.listing_id AND m.buyer_id IS NOT NULL
      ORDER BY m.created_at ASC, m.id ASC LIMIT 1;
      NEW.buyer_id := v_buyer;
    ELSE
      NEW.buyer_id := NEW.sender_id;
    END IF;
  END IF;

  IF NEW.recipient_id IS NULL THEN
    IF v_is_vendor THEN
      NEW.recipient_id := NEW.buyer_id;
    ELSE
      SELECT u.id INTO v_owner
      FROM public.external_listings el
      JOIN public.users u ON lower(u.email) = lower(el.owner_email)
      WHERE el.wp_id = NEW.listing_id LIMIT 1;
      IF v_owner IS NULL THEN
        SELECT w.owner_user_id INTO v_owner FROM public.workshops w WHERE w.id = NEW.vendor_wp_id;
      END IF;
      NEW.recipient_id := v_owner;
    END IF;
  END IF;

  IF NEW.conversation_id IS NULL THEN
    NEW.conversation_id := md5('lm:' || NEW.listing_id::text || ':' || COALESCE(NEW.buyer_id, NEW.sender_id)::text)::uuid;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lm_fill_conversation ON public.listing_messages;
CREATE TRIGGER trg_lm_fill_conversation
BEFORE INSERT ON public.listing_messages
FOR EACH ROW EXECUTE FUNCTION public.listing_message_fill_conversation();

-- 4. Autorização por participação
CREATE OR REPLACE FUNCTION public.is_listing_conversation_participant(_conversation_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.listing_messages m
    WHERE m.conversation_id = _conversation_id
      AND (
        m.sender_id = public.current_app_user_id()
        OR m.buyer_id = public.current_app_user_id()
        OR m.recipient_id = public.current_app_user_id()
        OR public.is_listing_vendor(m.vendor_wp_id, m.listing_id)
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.lm_sender_is_vendor(integer, integer, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.listing_message_fill_conversation() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_listing_conversation_participant(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_listing_conversation_participant(uuid) TO authenticated;

DROP POLICY IF EXISTS "Sender view listing msgs" ON public.listing_messages;
DROP POLICY IF EXISTS "Vendor view listing msgs" ON public.listing_messages;
DROP POLICY IF EXISTS "Vendor update listing reply" ON public.listing_messages;
DROP POLICY IF EXISTS "Sender insert listing msg" ON public.listing_messages;

CREATE POLICY "Participants view listing msgs" ON public.listing_messages
FOR SELECT TO authenticated
USING (
  sender_id = public.current_app_user_id()
  OR buyer_id = public.current_app_user_id()
  OR recipient_id = public.current_app_user_id()
  OR public.is_listing_vendor(vendor_wp_id, listing_id)
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Sender insert listing msg" ON public.listing_messages
FOR INSERT TO authenticated
WITH CHECK (sender_id = public.current_app_user_id());

CREATE POLICY "Participants update listing msgs" ON public.listing_messages
FOR UPDATE TO authenticated
USING (
  sender_id = public.current_app_user_id()
  OR recipient_id = public.current_app_user_id()
  OR public.is_listing_vendor(vendor_wp_id, listing_id)
)
WITH CHECK (
  sender_id = public.current_app_user_id()
  OR recipient_id = public.current_app_user_id()
  OR public.is_listing_vendor(vendor_wp_id, listing_id)
);

-- 5. Notificação usa o destinatário real da conversa
CREATE OR REPLACE FUNCTION public.notify_listing_message_received()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_recipient_auth uuid;
  v_sender_auth uuid;
  v_sender_name text;
  v_listing_title text;
  v_is_sender_vendor boolean;
BEGIN
  IF NEW.recipient_id IS NULL THEN RETURN NEW; END IF;

  SELECT u.auth_user_id, COALESCE(NULLIF(trim(u.name), ''), split_part(u.email, '@', 1), 'Usuário')
    INTO v_sender_auth, v_sender_name
  FROM public.users u WHERE u.id = NEW.sender_id;

  SELECT u.auth_user_id INTO v_recipient_auth FROM public.users u WHERE u.id = NEW.recipient_id;
  IF v_recipient_auth IS NULL OR v_recipient_auth = v_sender_auth THEN RETURN NEW; END IF;

  v_is_sender_vendor := public.lm_sender_is_vendor(NEW.sender_id, NEW.listing_id, NEW.vendor_wp_id);

  SELECT COALESCE(NULLIF(NEW.listing_title, ''), NULLIF(el.title, ''), 'seu classificado')
    INTO v_listing_title
  FROM public.external_listings el WHERE el.wp_id = NEW.listing_id LIMIT 1;
  v_listing_title := COALESCE(v_listing_title, NULLIF(NEW.listing_title, ''), 'seu classificado');

  INSERT INTO public.user_notifications (user_id, actor_id, type, title, body, link)
  VALUES (
    v_recipient_auth,
    v_sender_auth,
    CASE WHEN v_is_sender_vendor THEN 'listing_reply' ELSE 'listing_message' END,
    CASE WHEN v_is_sender_vendor
      THEN '💬 Resposta sobre: ' || left(v_listing_title, 70)
      ELSE '💬 Nova mensagem sobre: ' || left(v_listing_title, 70) END,
    v_sender_name || ': ' || left(COALESCE(NEW.content, ''), 140),
    '/mensagens'
  );
  RETURN NEW;
END;
$$;

-- 6. push_subscriptions: vínculo conta x aparelho auditável
ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS logout_at timestamptz;

UPDATE public.push_subscriptions
SET is_active = false, logout_at = now()
WHERE device_id IS NULL AND is_active;

CREATE INDEX IF NOT EXISTS idx_push_subs_active_user ON public.push_subscriptions(user_id) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_push_subs_device ON public.push_subscriptions(device_id) WHERE is_active;
