-- ============================================================
-- CRM Integration: per-user email forwarding of new leads
-- ============================================================

-- 1) User settings
CREATE TABLE IF NOT EXISTS public.user_crm_integrations (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  lead_email text,
  provider_hint text,
  notes text,
  updated_by_admin uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT crm_lead_email_shape CHECK (
    lead_email IS NULL OR lead_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  CONSTRAINT crm_enabled_requires_email CHECK (
    NOT enabled OR (lead_email IS NOT NULL AND length(trim(lead_email)) > 0)
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_crm_integrations TO authenticated;
GRANT ALL ON public.user_crm_integrations TO service_role;

ALTER TABLE public.user_crm_integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "crm_int_self_select" ON public.user_crm_integrations
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "crm_int_self_insert" ON public.user_crm_integrations
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "crm_int_self_update" ON public.user_crm_integrations
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "crm_int_admin_delete" ON public.user_crm_integrations
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_user_crm_integrations_updated
  BEFORE UPDATE ON public.user_crm_integrations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2) Lead dispatch log
CREATE TABLE IF NOT EXISTS public.crm_lead_log (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  listing_id integer,
  listing_message_id integer,
  recipient_email text NOT NULL,
  buyer_email text,
  status text NOT NULL CHECK (status IN ('sent', 'failed', 'suppressed', 'test')),
  error text,
  subject text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS crm_lead_log_user_created_idx
  ON public.crm_lead_log (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS crm_lead_log_msg_idx
  ON public.crm_lead_log (listing_message_id)
  WHERE listing_message_id IS NOT NULL;

GRANT SELECT ON public.crm_lead_log TO authenticated;
GRANT ALL ON public.crm_lead_log TO service_role;

ALTER TABLE public.crm_lead_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "crm_log_self_select" ON public.crm_lead_log
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));