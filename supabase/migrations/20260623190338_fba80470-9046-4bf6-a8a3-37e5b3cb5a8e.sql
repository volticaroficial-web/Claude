CREATE OR REPLACE FUNCTION public.is_listing_vendor(_vendor_wp_id integer, _listing_id integer DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH me AS (
    SELECT lower(u.email) AS email, u.id AS app_user_id
    FROM public.users u
    WHERE u.auth_user_id = auth.uid()
    LIMIT 1
  )
  SELECT EXISTS (
    SELECT 1
    FROM public.external_listings el
    JOIN me ON lower(el.owner_email) = me.email
    WHERE (
      (_vendor_wp_id IS NOT NULL AND el.owner_wp_user_id = _vendor_wp_id)
      OR (_listing_id IS NOT NULL AND el.wp_id = _listing_id)
    )
  )
  OR EXISTS (
    SELECT 1
    FROM public.seller_email_map sm
    JOIN me ON lower(sm.email) = me.email
    WHERE sm.active = true
      AND sm.wp_user_id = _vendor_wp_id
  )
  OR EXISTS (
    SELECT 1
    FROM public.workshops w
    JOIN me ON w.owner_user_id = me.app_user_id
    WHERE w.id = _vendor_wp_id
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_listing_vendor(integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_listing_vendor(integer, integer) TO service_role;

DROP POLICY IF EXISTS "Vendor view listing msgs" ON public.listing_messages;
CREATE POLICY "Vendor view listing msgs"
ON public.listing_messages
FOR SELECT
TO authenticated
USING (public.is_listing_vendor(vendor_wp_id, listing_id));

DROP POLICY IF EXISTS "Vendor update listing reply" ON public.listing_messages;
CREATE POLICY "Vendor update listing reply"
ON public.listing_messages
FOR UPDATE
TO authenticated
USING (public.is_listing_vendor(vendor_wp_id, listing_id))
WITH CHECK (public.is_listing_vendor(vendor_wp_id, listing_id));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'listing_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.listing_messages;
  END IF;
END $$;

ALTER TABLE public.listing_messages REPLICA IDENTITY FULL;