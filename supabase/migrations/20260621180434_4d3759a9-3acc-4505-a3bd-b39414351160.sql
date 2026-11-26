
-- ============================================================
-- 1) Pagamento aprovado em oficina → notifica dono
-- ============================================================
CREATE OR REPLACE FUNCTION public.notify_payment_approved()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_owner_auth uuid;
  v_workshop_name text;
  v_amount numeric;
BEGIN
  IF NEW.status <> 'approved' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'approved' THEN RETURN NEW; END IF;

  SELECT u.auth_user_id, w.name
    INTO v_owner_auth, v_workshop_name
  FROM public.workshops w
  JOIN public.users u ON u.id = w.owner_user_id
  WHERE w.id = NEW.workshop_id;

  IF v_owner_auth IS NULL THEN RETURN NEW; END IF;

  v_amount := COALESCE(NEW.amount_cents, 0) / 100.0;

  INSERT INTO public.user_notifications (user_id, type, title, body, link)
  VALUES (
    v_owner_auth,
    'payment_approved',
    '💰 Pagamento confirmado',
    format('Você recebeu R$ %s em %s.', to_char(v_amount, 'FM999G999D00'), COALESCE(v_workshop_name, 'sua oficina')),
    '/painel'
  );
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notify_payment_approved ON public.payments;
CREATE TRIGGER trg_notify_payment_approved
AFTER INSERT OR UPDATE OF status ON public.payments
FOR EACH ROW EXECUTE FUNCTION public.notify_payment_approved();

-- ============================================================
-- 2) Relatório de veículo pronto → notifica solicitante
-- ============================================================
CREATE OR REPLACE FUNCTION public.notify_vehicle_report_ready()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_auth uuid;
BEGIN
  IF NEW.status NOT IN ('completed', 'ready', 'done') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = NEW.status THEN RETURN NEW; END IF;
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;

  SELECT auth_user_id INTO v_auth FROM public.users WHERE id = NEW.user_id;
  IF v_auth IS NULL THEN RETURN NEW; END IF;

  INSERT INTO public.user_notifications (user_id, type, title, body, link)
  VALUES (
    v_auth,
    'vehicle_report_ready',
    '🚗 Relatório pronto',
    format('Seu relatório da placa %s já está disponível.', COALESCE(NEW.plate, '')),
    '/garagem/relatorio/' || NEW.id::text
  );
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notify_vehicle_report_ready ON public.vehicle_reports;
CREATE TRIGGER trg_notify_vehicle_report_ready
AFTER INSERT OR UPDATE OF status ON public.vehicle_reports
FOR EACH ROW EXECUTE FUNCTION public.notify_vehicle_report_ready();

-- ============================================================
-- 3) Novo recall → notifica donos de veículos compatíveis
-- ============================================================
CREATE OR REPLACE FUNCTION public.notify_new_recall()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.user_notifications (user_id, type, title, body, link)
  SELECT DISTINCT
    u.auth_user_id,
    'recall',
    '⚠️ Novo recall para seu veículo',
    format('%s %s: %s', NEW.manufacturer, NEW.model, COALESCE(NEW.reason, 'Acesse para detalhes.')),
    '/garagem/veiculo/' || v.id::text
  FROM public.user_vehicles v
  JOIN public.users u ON u.id = v.user_id
  WHERE u.auth_user_id IS NOT NULL
    AND v.brand_text ILIKE NEW.manufacturer
    AND v.model_text ILIKE NEW.model
    AND (NEW.year_start IS NULL OR v.purchase_year IS NULL OR v.purchase_year >= NEW.year_start)
    AND (NEW.year_end   IS NULL OR v.purchase_year IS NULL OR v.purchase_year <= NEW.year_end);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notify_new_recall ON public.vehicle_recalls;
CREATE TRIGGER trg_notify_new_recall
AFTER INSERT ON public.vehicle_recalls
FOR EACH ROW EXECUTE FUNCTION public.notify_new_recall();

-- ============================================================
-- 4) Manutenção registrada → confirma para o dono
-- ============================================================
CREATE OR REPLACE FUNCTION public.notify_service_record_added()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_auth uuid;
  v_vehicle text;
BEGIN
  SELECT u.auth_user_id,
         COALESCE(v.nickname, v.brand_text || ' ' || v.model_text, 'seu veículo')
    INTO v_auth, v_vehicle
  FROM public.user_vehicles v
  JOIN public.users u ON u.id = v.user_id
  WHERE v.id = NEW.user_vehicle_id;

  IF v_auth IS NULL THEN RETURN NEW; END IF;

  INSERT INTO public.user_notifications (user_id, type, title, body, link)
  VALUES (
    v_auth,
    'service_record',
    '🔧 Manutenção registrada',
    format('%s adicionado ao histórico de %s.', COALESCE(NEW.title, 'Serviço'), v_vehicle),
    '/garagem/veiculo/' || NEW.user_vehicle_id::text
  );
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notify_service_record_added ON public.service_records;
CREATE TRIGGER trg_notify_service_record_added
AFTER INSERT ON public.service_records
FOR EACH ROW EXECUTE FUNCTION public.notify_service_record_added();

-- ============================================================
-- 5) Veículo adicionado à garagem → boas-vindas
-- ============================================================
CREATE OR REPLACE FUNCTION public.notify_vehicle_added()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_auth uuid;
  v_label text;
BEGIN
  SELECT auth_user_id INTO v_auth FROM public.users WHERE id = NEW.user_id;
  IF v_auth IS NULL THEN RETURN NEW; END IF;

  v_label := COALESCE(NEW.nickname, NULLIF(trim(coalesce(NEW.brand_text,'') || ' ' || coalesce(NEW.model_text,'')), ''), 'seu novo veículo');

  INSERT INTO public.user_notifications (user_id, type, title, body, link)
  VALUES (
    v_auth,
    'vehicle_added',
    '🚙 Veículo adicionado',
    format('%s entrou na sua garagem VoltiCar. Bom uso!', v_label),
    '/garagem/veiculo/' || NEW.id::text
  );
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notify_vehicle_added ON public.user_vehicles;
CREATE TRIGGER trg_notify_vehicle_added
AFTER INSERT ON public.user_vehicles
FOR EACH ROW EXECUTE FUNCTION public.notify_vehicle_added();
