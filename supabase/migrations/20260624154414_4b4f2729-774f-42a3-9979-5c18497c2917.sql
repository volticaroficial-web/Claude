-- Trigger que detecta DTCs novos quando uma sessão OBD é finalizada
-- e insere uma notificação no usuário dono do veículo.

CREATE OR REPLACE FUNCTION public.notify_new_dtc_on_session()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev_dtcs jsonb;
  v_new_dtcs jsonb;
  v_diff text[];
  v_auth uuid;
  v_label text;
BEGIN
  -- Só dispara quando ended_at passa de NULL para um valor (sessão finalizada)
  IF NEW.ended_at IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.ended_at IS NOT NULL THEN RETURN NEW; END IF;

  v_new_dtcs := COALESCE(to_jsonb(NEW.dtcs), '[]'::jsonb);
  IF jsonb_typeof(v_new_dtcs) <> 'array' OR jsonb_array_length(v_new_dtcs) = 0 THEN
    RETURN NEW;
  END IF;

  -- Sessão anterior do mesmo veículo
  SELECT COALESCE(to_jsonb(dtcs), '[]'::jsonb)
    INTO v_prev_dtcs
  FROM public.obd_sessions
  WHERE user_vehicle_id = NEW.user_vehicle_id
    AND id <> NEW.id
    AND ended_at IS NOT NULL
  ORDER BY ended_at DESC
  LIMIT 1;

  v_prev_dtcs := COALESCE(v_prev_dtcs, '[]'::jsonb);

  -- Diferença: códigos presentes em NEW mas não em PREV
  SELECT array_agg(elem)
    INTO v_diff
  FROM (
    SELECT jsonb_array_elements_text(v_new_dtcs) AS elem
    EXCEPT
    SELECT jsonb_array_elements_text(v_prev_dtcs)
  ) t;

  IF v_diff IS NULL OR array_length(v_diff, 1) = 0 THEN
    RETURN NEW;
  END IF;

  -- Veículo + auth
  SELECT u.auth_user_id,
         COALESCE(v.nickname, NULLIF(trim(coalesce(v.brand_text,'') || ' ' || coalesce(v.model_text,'')), ''), 'seu veículo')
    INTO v_auth, v_label
  FROM public.user_vehicles v
  JOIN public.users u ON u.id = v.user_id
  WHERE v.id = NEW.user_vehicle_id;

  IF v_auth IS NULL THEN RETURN NEW; END IF;

  INSERT INTO public.user_notifications (user_id, type, title, body, link)
  VALUES (
    v_auth,
    'obd_new_dtc',
    '⚠️ Novo código de falha detectado',
    format('%s apresentou novo(s) DTC(s): %s', v_label, array_to_string(v_diff, ', ')),
    '/garagem/veiculo/' || NEW.user_vehicle_id::text || '/obd'
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_new_dtc_on_session ON public.obd_sessions;
CREATE TRIGGER trg_notify_new_dtc_on_session
AFTER INSERT OR UPDATE OF ended_at ON public.obd_sessions
FOR EACH ROW
EXECUTE FUNCTION public.notify_new_dtc_on_session();