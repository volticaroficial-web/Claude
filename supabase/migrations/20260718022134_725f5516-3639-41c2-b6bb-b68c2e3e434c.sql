
-- 1) charging_stations
DROP POLICY IF EXISTS "Public read stations" ON public.charging_stations;
CREATE POLICY "Public read public stations" ON public.charging_stations
  FOR SELECT TO anon, authenticated
  USING (is_public = true);
CREATE POLICY "Owner read own stations" ON public.charging_stations
  FOR SELECT TO authenticated
  USING (submitted_by IS NOT NULL AND submitted_by = (auth.uid())::text);

-- 2) supporters: column-level grants exclude `contact`
REVOKE SELECT ON public.supporters FROM anon, authenticated;
GRANT SELECT (id, display_name, amount, message, anonymous, approved, created_at, updated_at)
  ON public.supporters TO anon, authenticated;
GRANT ALL ON public.supporters TO service_role;

-- 3) acceleration_tests
DROP POLICY IF EXISTS "Public read accel" ON public.acceleration_tests;
CREATE POLICY "Owner or admin read accel" ON public.acceleration_tests
  FOR SELECT TO authenticated
  USING (user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'::app_role));

-- 4) Replace always-true non-SELECT policies
DROP POLICY IF EXISTS "Anyone create lead" ON public.leads;
CREATE POLICY "Anyone create lead" ON public.leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (name IS NOT NULL AND phone IS NOT NULL AND workshop_id IS NOT NULL);

DROP POLICY IF EXISTS "Anyone insert view" ON public.listing_views;
CREATE POLICY "Anyone insert view" ON public.listing_views
  FOR INSERT TO anon, authenticated
  WITH CHECK (listing_id IS NOT NULL AND length(listing_id) > 0);

DROP POLICY IF EXISTS "Auth insert review" ON public.reviews;
CREATE POLICY "Auth insert review" ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (rating BETWEEN 1 AND 5 AND workshop_id IS NOT NULL);

DROP POLICY IF EXISTS "obd_interest_public_insert" ON public.obd_interest_leads;
CREATE POLICY "obd_interest_public_insert" ON public.obd_interest_leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (email IS NOT NULL AND name IS NOT NULL AND phone IS NOT NULL);

DROP POLICY IF EXISTS "svc manage due" ON public.maintenance_due_sent;
CREATE POLICY "Admin manage due" ON public.maintenance_due_sent
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- 5) Lock down SECURITY DEFINER functions from direct execution
REVOKE EXECUTE ON FUNCTION public.notify_chat_message() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_listing_sold() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_new_dtc_on_session() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_new_recall() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_service_record_added() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_vehicle_added() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_vehicle_report_ready() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_listing_message_received() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_admin_obd_interest() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_admin_woocommerce_payment() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_payment_approved() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.community_handle_comment_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.community_handle_comment_delete() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.community_handle_like_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.community_handle_like_delete() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.dispatch_user_notification_push() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.recalc_quote_totals() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.prevent_user_email_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.email_queue_wake() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.email_queue_dispatch() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.push_resolve_audience(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refresh_obd_pid_aggregates() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refresh_obd_pid_label_hypotheses() FROM PUBLIC, anon, authenticated;
