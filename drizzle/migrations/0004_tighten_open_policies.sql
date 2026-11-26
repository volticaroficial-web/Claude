DROP POLICY IF EXISTS "Anyone update view" ON public.listing_views;
DROP POLICY IF EXISTS "anyone can refresh own device row" ON public.app_installs;
DROP POLICY IF EXISTS "anyone can register an install" ON public.app_installs;
DROP POLICY IF EXISTS "Public read vehicle images" ON storage.objects;
DROP POLICY IF EXISTS "Public read community images" ON storage.objects;
CREATE POLICY "Auth users read own community images" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'community' AND (auth.uid())::text = (storage.foldername(name))[1]);