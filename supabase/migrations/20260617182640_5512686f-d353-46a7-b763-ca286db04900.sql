
-- 1. Allow null scheduled_at for pending-schedule appointments coming from approved quotes
ALTER TABLE public.workshop_appointments ALTER COLUMN scheduled_at DROP NOT NULL;
ALTER TABLE public.workshop_appointments ADD COLUMN IF NOT EXISTS quote_id BIGINT;

-- 2. quotes table
CREATE TABLE public.quotes (
  id BIGSERIAL PRIMARY KEY,
  workshop_id INTEGER NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  client_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  vehicle_id INTEGER REFERENCES public.user_vehicles(id) ON DELETE SET NULL,
  vehicle_snapshot JSONB,
  client_snapshot JSONB,
  workshop_snapshot JSONB,
  status TEXT NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested','draft','sent','viewed','approved','rejected','revision_requested','expired','cancelled')),
  client_request TEXT,
  workshop_notes TEXT,
  payment_terms TEXT,
  estimated_duration TEXT,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  valid_until DATE,
  rejection_reason TEXT,
  appointment_id BIGINT REFERENCES public.workshop_appointments(id) ON DELETE SET NULL,
  sent_at TIMESTAMPTZ,
  responded_at TIMESTAMPTZ,
  viewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_quotes_workshop ON public.quotes(workshop_id);
CREATE INDEX idx_quotes_client ON public.quotes(client_user_id);
CREATE INDEX idx_quotes_status ON public.quotes(status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotes TO authenticated;
GRANT ALL ON public.quotes TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.quotes_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.quotes_id_seq TO service_role;

ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clients see own quotes" ON public.quotes
  FOR SELECT TO authenticated
  USING (client_user_id = public.current_app_user_id());

CREATE POLICY "Workshop staff see own workshop quotes" ON public.quotes
  FOR SELECT TO authenticated
  USING (workshop_id IN (SELECT workshop_id FROM public.users WHERE auth_user_id = auth.uid() AND workshop_id IS NOT NULL));

CREATE POLICY "Admins see all quotes" ON public.quotes
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients create own quote requests" ON public.quotes
  FOR INSERT TO authenticated
  WITH CHECK (client_user_id = public.current_app_user_id() AND status = 'requested');

CREATE POLICY "Workshop staff update own workshop quotes" ON public.quotes
  FOR UPDATE TO authenticated
  USING (workshop_id IN (SELECT workshop_id FROM public.users WHERE auth_user_id = auth.uid() AND workshop_id IS NOT NULL))
  WITH CHECK (workshop_id IN (SELECT workshop_id FROM public.users WHERE auth_user_id = auth.uid() AND workshop_id IS NOT NULL));

CREATE POLICY "Clients respond to own quotes" ON public.quotes
  FOR UPDATE TO authenticated
  USING (client_user_id = public.current_app_user_id())
  WITH CHECK (client_user_id = public.current_app_user_id());

-- 3. quote_items
CREATE TABLE public.quote_items (
  id BIGSERIAL PRIMARY KEY,
  quote_id BIGINT NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('service','part')),
  description TEXT NOT NULL,
  brand TEXT,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_quote_items_quote ON public.quote_items(quote_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quote_items TO authenticated;
GRANT ALL ON public.quote_items TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.quote_items_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.quote_items_id_seq TO service_role;

ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Quote items follow quote access (select)" ON public.quote_items
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.quotes q WHERE q.id = quote_items.quote_id AND (
      q.client_user_id = public.current_app_user_id()
      OR q.workshop_id IN (SELECT workshop_id FROM public.users WHERE auth_user_id = auth.uid() AND workshop_id IS NOT NULL)
      OR public.has_role(auth.uid(), 'admin')
    )
  ));

CREATE POLICY "Workshop staff manage own quote items" ON public.quote_items
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.quotes q WHERE q.id = quote_items.quote_id AND (
      q.workshop_id IN (SELECT workshop_id FROM public.users WHERE auth_user_id = auth.uid() AND workshop_id IS NOT NULL)
      OR public.has_role(auth.uid(), 'admin')
    )
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.quotes q WHERE q.id = quote_items.quote_id AND (
      q.workshop_id IN (SELECT workshop_id FROM public.users WHERE auth_user_id = auth.uid() AND workshop_id IS NOT NULL)
      OR public.has_role(auth.uid(), 'admin')
    )
  ));

-- 4. quote_history
CREATE TABLE public.quote_history (
  id BIGSERIAL PRIMARY KEY,
  quote_id BIGINT NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  actor_role TEXT,
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_quote_history_quote ON public.quote_history(quote_id);

GRANT SELECT, INSERT ON public.quote_history TO authenticated;
GRANT ALL ON public.quote_history TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.quote_history_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.quote_history_id_seq TO service_role;

ALTER TABLE public.quote_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Quote history follows quote access" ON public.quote_history
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.quotes q WHERE q.id = quote_history.quote_id AND (
      q.client_user_id = public.current_app_user_id()
      OR q.workshop_id IN (SELECT workshop_id FROM public.users WHERE auth_user_id = auth.uid() AND workshop_id IS NOT NULL)
      OR public.has_role(auth.uid(), 'admin')
    )
  ));

-- Inserts go through server functions using service role.

-- 5. Trigger: recalc totals on quote_items changes
CREATE OR REPLACE FUNCTION public.recalc_quote_totals()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  qid BIGINT;
  new_subtotal NUMERIC(12,2);
  cur_discount NUMERIC(12,2);
BEGIN
  qid := COALESCE(NEW.quote_id, OLD.quote_id);
  SELECT COALESCE(SUM(quantity * unit_price), 0) INTO new_subtotal
    FROM public.quote_items WHERE quote_id = qid;
  SELECT discount INTO cur_discount FROM public.quotes WHERE id = qid;
  UPDATE public.quotes
    SET subtotal = new_subtotal,
        total = GREATEST(new_subtotal - COALESCE(cur_discount, 0), 0),
        updated_at = now()
    WHERE id = qid;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_quote_item_total()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.total := ROUND(NEW.quantity * NEW.unit_price, 2);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_quote_items_set_total
  BEFORE INSERT OR UPDATE ON public.quote_items
  FOR EACH ROW EXECUTE FUNCTION public.set_quote_item_total();

CREATE TRIGGER trg_quote_items_recalc
  AFTER INSERT OR UPDATE OR DELETE ON public.quote_items
  FOR EACH ROW EXECUTE FUNCTION public.recalc_quote_totals();

-- updated_at trigger on quotes
CREATE TRIGGER trg_quotes_updated_at
  BEFORE UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
