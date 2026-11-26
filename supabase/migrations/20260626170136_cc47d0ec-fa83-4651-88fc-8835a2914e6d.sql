DROP POLICY IF EXISTS "Anyone can submit obd interest" ON public.obd_interest_leads;
CREATE POLICY "obd_interest_public_insert" ON public.obd_interest_leads
  AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);