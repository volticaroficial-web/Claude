
REVOKE SELECT (mp_payment_id) ON public.workshops FROM anon, authenticated, PUBLIC;
GRANT SELECT (mp_payment_id) ON public.workshops TO service_role;

-- Allow owners and admins to read mp_payment_id via a targeted policy path.
-- Owners already have full row access via "Owners can manage their own workshops",
-- but column-level GRANTs apply on top of RLS. Grant column select to authenticated
-- and rely on RLS to restrict to owner/admin only.
-- Create a scoped policy that limits SELECT of mp_payment_id via a view, since column
-- privileges cannot be conditional. Simpler path: expose mp_payment_id only via a
-- SECURITY DEFINER function callable by the owner.
CREATE OR REPLACE FUNCTION public.get_workshop_mp_payment_id(_workshop_id integer)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT w.mp_payment_id
  FROM public.workshops w
  WHERE w.id = _workshop_id
    AND (
      w.owner_user_id = public.current_app_user_id()
      OR public.has_role(auth.uid(), 'admin'::app_role)
    );
$$;

REVOKE ALL ON FUNCTION public.get_workshop_mp_payment_id(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_workshop_mp_payment_id(integer) TO authenticated;
