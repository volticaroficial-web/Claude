
-- 1) Índice único (source, entity_ref) para idempotência de pedidos WC
-- entity_ref guarda o WC order id como texto
CREATE UNIQUE INDEX IF NOT EXISTS payments_source_entity_ref_uniq
  ON public.payments(source, entity_ref)
  WHERE entity_ref IS NOT NULL;

-- 2) Tabela leve para estado de sincronizações agendadas
CREATE TABLE IF NOT EXISTS public.sync_state (
  key TEXT PRIMARY KEY,
  last_run_at TIMESTAMPTZ,
  last_cursor TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.sync_state TO authenticated;
GRANT ALL ON public.sync_state TO service_role;
ALTER TABLE public.sync_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin read sync_state" ON public.sync_state
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 3) Gatilho: notifica admins quando entra pagamento WooCommerce aprovado
CREATE OR REPLACE FUNCTION public.notify_admin_woocommerce_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid;
  v_amount numeric;
BEGIN
  IF NEW.source IS DISTINCT FROM 'woocommerce' THEN RETURN NEW; END IF;
  IF NEW.status NOT IN ('approved','completed','processing') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = NEW.status THEN RETURN NEW; END IF;

  v_amount := COALESCE(NEW.amount_cents, 0) / 100.0;

  FOR v_admin IN SELECT ur.user_id FROM public.user_roles ur WHERE ur.role = 'admin'
  LOOP
    INSERT INTO public.user_notifications (user_id, type, title, body, link)
    VALUES (
      v_admin,
      'payment_approved',
      '💰 Nova venda na loja VoltiCar',
      format('Pedido #%s — %s — R$ %s',
             COALESCE(NEW.entity_ref, '?'),
             COALESCE(NEW.description, 'Produto WooCommerce'),
             to_char(v_amount, 'FM999G999D00')),
      '/admin?tab=financial'
    );
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_admin_woocommerce_payment ON public.payments;
CREATE TRIGGER trg_notify_admin_woocommerce_payment
AFTER INSERT OR UPDATE OF status ON public.payments
FOR EACH ROW EXECUTE FUNCTION public.notify_admin_woocommerce_payment();
