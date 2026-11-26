
CREATE TABLE public.obd_interest_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  device text,
  vehicle text,
  has_dongle boolean DEFAULT false,
  notes text,
  user_agent text,
  source text DEFAULT 'obd_coming_soon',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_interest_leads TO authenticated;
GRANT INSERT ON public.obd_interest_leads TO anon;
GRANT ALL ON public.obd_interest_leads TO service_role;

ALTER TABLE public.obd_interest_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit obd interest"
  ON public.obd_interest_leads
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins manage obd interest"
  ON public.obd_interest_leads
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.notify_admin_obd_interest()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid;
BEGIN
  FOR v_admin IN
    SELECT ur.user_id FROM public.user_roles ur WHERE ur.role = 'admin'
  LOOP
    INSERT INTO public.user_notifications (user_id, type, title, body, link)
    VALUES (
      v_admin,
      'obd_interest',
      '🔔 Novo interessado no OBD',
      format('%s (%s · %s)%s', NEW.name, NEW.email, NEW.phone,
        CASE WHEN NEW.device IS NOT NULL AND length(NEW.device) > 0
             THEN ' — ' || NEW.device ELSE '' END),
      '/admin?tab=obd-interest'
    );
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notify_admin_obd_interest
AFTER INSERT ON public.obd_interest_leads
FOR EACH ROW EXECUTE FUNCTION public.notify_admin_obd_interest();

CREATE INDEX idx_obd_interest_leads_created ON public.obd_interest_leads (created_at DESC);
