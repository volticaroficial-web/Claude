
-- 1) Trigger: classificado vendido -> notifica o dono
CREATE OR REPLACE FUNCTION public.notify_listing_sold()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_auth uuid; v_title text;
BEGIN
  IF TG_OP <> 'UPDATE' THEN RETURN NEW; END IF;
  IF lower(coalesce(NEW.status,'')) NOT IN ('sold','vendido','sold_out','soldout','closed') THEN RETURN NEW; END IF;
  IF lower(coalesce(OLD.status,'')) = lower(coalesce(NEW.status,'')) THEN RETURN NEW; END IF;

  SELECT u.auth_user_id INTO v_auth
  FROM public.users u
  WHERE lower(u.email) = lower(NEW.owner_email) AND u.auth_user_id IS NOT NULL
  LIMIT 1;
  IF v_auth IS NULL THEN RETURN NEW; END IF;

  v_title := COALESCE(NULLIF(NEW.title,''), 'seu classificado');

  INSERT INTO public.user_notifications (user_id, type, title, body, link)
  VALUES (
    v_auth,
    'listing_sold',
    '🎉 Anúncio marcado como vendido',
    format('%s foi marcado como vendido. Parabéns pela venda!', v_title),
    COALESCE(NEW.permalink, '/classificados/' || NEW.wp_id::text)
  );
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notify_listing_sold ON public.external_listings;
CREATE TRIGGER trg_notify_listing_sold
AFTER UPDATE OF status ON public.external_listings
FOR EACH ROW EXECUTE FUNCTION public.notify_listing_sold();

-- 2) Cron: scan diário de manutenção vencendo (D-30 e D-7)
-- Insere user_notifications tipo maintenance_due; idempotente via chave composta (user_vehicle_id, template_id, window)
CREATE TABLE IF NOT EXISTS public.maintenance_due_sent (
  id bigserial PRIMARY KEY,
  user_vehicle_id integer NOT NULL,
  maintenance_template_id integer NOT NULL,
  window_days integer NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_vehicle_id, maintenance_template_id, window_days)
);
GRANT SELECT, INSERT ON public.maintenance_due_sent TO authenticated;
GRANT ALL ON public.maintenance_due_sent TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.maintenance_due_sent_id_seq TO authenticated, service_role;
ALTER TABLE public.maintenance_due_sent ENABLE ROW LEVEL SECURITY;
CREATE POLICY "svc manage due" ON public.maintenance_due_sent FOR ALL TO service_role USING (true) WITH CHECK (true);
