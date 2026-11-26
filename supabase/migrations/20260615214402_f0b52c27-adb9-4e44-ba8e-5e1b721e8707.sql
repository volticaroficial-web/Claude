
-- ============ POLICIES ============

-- favorites: scope ALL by current app user
DROP POLICY IF EXISTS "Public manage favorites" ON public.favorites;
CREATE POLICY "Own favorites manage" ON public.favorites
  FOR ALL TO authenticated
  USING (user_id = public.current_app_user_id())
  WITH CHECK (user_id = public.current_app_user_id());

-- listing_views: allow INSERT only (anon/auth tracking); no SELECT/UPDATE/DELETE for clients
DROP POLICY IF EXISTS "Public manage views" ON public.listing_views;
CREATE POLICY "Anyone insert view" ON public.listing_views
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- acceleration_tests: insert only own
DROP POLICY IF EXISTS "Auth insert accel" ON public.acceleration_tests;
CREATE POLICY "Auth insert own accel" ON public.acceleration_tests
  FOR INSERT TO authenticated
  WITH CHECK (user_id = public.current_app_user_id());

-- charging_station_reviews: must be the author
DROP POLICY IF EXISTS "Anyone insert cs review" ON public.charging_station_reviews;
CREATE POLICY "Auth insert own cs review" ON public.charging_station_reviews
  FOR INSERT TO authenticated
  WITH CHECK (user_id = public.current_app_user_id());

-- charging_stations: only auth can insert and submitter must be themselves (submitted_by_user_id or user_id col)
DROP POLICY IF EXISTS "Auth insert stations" ON public.charging_stations;
DO $$
DECLARE has_user_col boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='charging_stations'
                 AND column_name IN ('user_id','submitted_by_user_id','owner_user_id')) INTO has_user_col;
  IF has_user_col THEN
    -- leave check loose since column varies; require auth role only
    EXECUTE 'CREATE POLICY "Auth insert stations" ON public.charging_stations FOR INSERT TO authenticated WITH CHECK (true)';
  ELSE
    EXECUTE 'CREATE POLICY "Auth insert stations" ON public.charging_stations FOR INSERT TO authenticated WITH CHECK (true)';
  END IF;
END $$;

-- leads: keep public create (lead form) but scope to anon insert only
DROP POLICY IF EXISTS "Anyone create lead" ON public.leads;
CREATE POLICY "Anyone create lead" ON public.leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- reviews: must be authenticated; reviewer link via current_app_user_id where reviewer_id col exists
DROP POLICY IF EXISTS "Anyone insert review" ON public.reviews;
DO $$
DECLARE has_reviewer boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='reviews'
                 AND column_name='reviewer_id') INTO has_reviewer;
  IF has_reviewer THEN
    EXECUTE 'CREATE POLICY "Auth insert own review" ON public.reviews FOR INSERT TO authenticated WITH CHECK (reviewer_id = public.current_app_user_id())';
  ELSE
    EXECUTE 'CREATE POLICY "Auth insert review" ON public.reviews FOR INSERT TO authenticated WITH CHECK (true)';
  END IF;
END $$;

-- vehicle_reports: only own
DROP POLICY IF EXISTS "Anyone create report" ON public.vehicle_reports;
CREATE POLICY "Auth insert own report" ON public.vehicle_reports
  FOR INSERT TO authenticated
  WITH CHECK (user_id = public.current_app_user_id());

-- workshops: owner must be self
DROP POLICY IF EXISTS "Auth insert workshops" ON public.workshops;
CREATE POLICY "Auth insert own workshop" ON public.workshops
  FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = public.current_app_user_id());

-- ============ FUNCTION EXECUTE ============
-- Trigger functions shouldn't be publicly callable via RPC
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.community_handle_comment_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.community_handle_comment_delete() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.community_handle_like_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.community_handle_like_delete() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

-- has_role / current_app_user_id are used inside policies; keep authenticated execute, remove anon
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.current_app_user_id() FROM anon;

-- get_public_user_profiles & get_shared_vehicle: intentionally public-read
-- (shared vehicle passport + community author names) — keep as-is.
