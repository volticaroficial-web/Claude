
CREATE OR REPLACE FUNCTION public.prevent_user_email_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Email changes must go through a verified flow'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_prevent_email_change ON public.users;
CREATE TRIGGER users_prevent_email_change
BEFORE UPDATE OF email ON public.users
FOR EACH ROW EXECUTE FUNCTION public.prevent_user_email_change();

DROP POLICY IF EXISTS "Auth insert stations" ON public.charging_stations;
CREATE POLICY "Auth insert stations" ON public.charging_stations
FOR INSERT TO authenticated
WITH CHECK (submitted_by IS NOT NULL AND submitted_by = auth.uid()::text);

DROP POLICY IF EXISTS "Auth upload workshops bucket" ON storage.objects;
CREATE POLICY "Auth upload workshops bucket" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'workshops'
  AND owner = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.workshops w
    JOIN public.users u ON u.id = w.owner_user_id
    WHERE u.auth_user_id = auth.uid()
      AND (storage.foldername(storage.objects.name))[1] = w.id::text
  )
);

DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.prevent_user_email_change()',
    'public.notify_chat_message()',
    'public.notify_listing_sold()',
    'public.notify_new_dtc_on_session()',
    'public.community_handle_comment_insert()',
    'public.community_handle_comment_delete()',
    'public.community_handle_like_insert()',
    'public.community_handle_like_delete()',
    'public.notify_new_recall()',
    'public.enqueue_email(text, jsonb)',
    'public.delete_email(text, bigint)',
    'public.email_queue_dispatch()',
    'public.read_email_batch(text, integer, integer)',
    'public.dispatch_user_notification_push()',
    'public.recalc_quote_totals()',
    'public.notify_service_record_added()',
    'public.handle_new_user()',
    'public.move_to_dlq(text, text, bigint, jsonb)',
    'public.notify_payment_approved()',
    'public.refresh_obd_pid_label_hypotheses()',
    'public.email_queue_wake()',
    'public.refresh_obd_pid_aggregates()',
    'public.notify_vehicle_added()',
    'public.notify_vehicle_report_ready()',
    'public.notify_admin_woocommerce_payment()',
    'public.notify_admin_obd_interest()',
    'public.push_resolve_audience(jsonb)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
  END LOOP;
END $$;
