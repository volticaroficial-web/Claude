REVOKE EXECUTE ON FUNCTION public.is_listing_vendor(integer, integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_listing_vendor(integer, integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_listing_vendor(integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_listing_vendor(integer, integer) TO service_role;