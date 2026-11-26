CREATE OR REPLACE FUNCTION public.notify_payment_approved()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_payer_auth uuid;
  v_entity_name text;
  v_amount numeric;
  v_amount_txt text;
  v_kind text;
  v_kind_label text;
  v_pending boolean := false;
  r record;
BEGIN
  IF NEW.status <> 'approved' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'approved' THEN RETURN NEW; END IF;

  v_amount := COALESCE(NEW.amount_cents, 0) / 100.0;
  v_amount_txt := to_char(v_amount, 'FM999G999D00');
  v_kind := COALESCE(NULLIF(NEW.source, ''), CASE WHEN NEW.workshop_id IS NOT NULL THEN 'workshop' ELSE 'other' END);

  v_kind_label := CASE v_kind
    WHEN 'workshop' THEN 'Oficina/serviço'
    WHEN 'woocommerce' THEN 'Loja VoltiCar'
    WHEN 'donation' THEN 'Apoio'
    WHEN 'report' THEN 'Consulta de placa'
    ELSE 'Pagamento'
  END;

  IF NEW.workshop_id IS NOT NULL THEN
    SELECT u.auth_user_id, w.name,
           COALESCE(w.admin_approved, false) = false
      INTO v_payer_auth, v_entity_name, v_pending
    FROM public.workshops w
    JOIN public.users u ON u.id = w.owner_user_id
    WHERE w.id = NEW.workshop_id;
  END IF;

  IF v_payer_auth IS NULL AND NEW.payer_email IS NOT NULL THEN
    SELECT u.auth_user_id INTO v_payer_auth
    FROM public.users u
    WHERE lower(u.email) = lower(NEW.payer_email)
    LIMIT 1;
  END IF;

  -- 1) Aviso para quem pagou
  IF v_payer_auth IS NOT NULL THEN
    INSERT INTO public.user_notifications (user_id, type, title, body, link)
    VALUES (
      v_payer_auth,
      'payment_approved',
      '✅ Pagamento aprovado',
      CASE
        WHEN NEW.workshop_id IS NOT NULL THEN
          format('Recebemos seu pagamento de R$ %s. O cadastro %s foi enviado para revisão da nossa equipe — você será avisado assim que for publicado.',
                 v_amount_txt, COALESCE(v_entity_name, 'da sua oficina/serviço'))
        ELSE
          format('Recebemos seu pagamento de R$ %s. Você será avisado assim que o processamento for concluído.', v_amount_txt)
      END,
      '/painel'
    );
  END IF;

  -- 2) Aviso para os administradores
  FOR r IN SELECT DISTINCT ur.user_id FROM public.user_roles ur WHERE ur.role = 'admin' LOOP
    IF v_payer_auth IS NULL OR r.user_id <> v_payer_auth THEN
      INSERT INTO public.user_notifications (user_id, type, title, body, link)
      VALUES (
        r.user_id,
        'payment_approved',
        '💰 Novo pagamento recebido',
        format('R$ %s — %s%s.%s',
               v_amount_txt,
               v_kind_label,
               CASE WHEN COALESCE(v_entity_name, NEW.payer_name) IS NOT NULL
                    THEN ' de ' || COALESCE(v_entity_name, NEW.payer_name) ELSE '' END,
               CASE WHEN NEW.workshop_id IS NOT NULL AND v_pending THEN ' Aguardando sua aprovação.' ELSE '' END),
        CASE WHEN NEW.workshop_id IS NOT NULL THEN '/admin?tab=pending' ELSE '/admin?tab=payments' END
      );
    END IF;
  END LOOP;

  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.notify_payment_approved() FROM PUBLIC, anon, authenticated;