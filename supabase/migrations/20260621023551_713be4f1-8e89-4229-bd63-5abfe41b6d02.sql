DROP POLICY IF EXISTS "authenticated noop" ON public.quote_photos;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quote_photos TO authenticated;
GRANT ALL ON public.quote_photos TO service_role;

CREATE POLICY "Quote photos follow quote access (select)"
ON public.quote_photos
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.quotes q
    WHERE q.id = quote_photos.quote_id
      AND (
        q.client_user_id = public.current_app_user_id()
        OR q.workshop_id IN (
          SELECT users.workshop_id FROM public.users
          WHERE users.auth_user_id = auth.uid() AND users.workshop_id IS NOT NULL
        )
        OR public.has_role(auth.uid(), 'admin'::public.app_role)
      )
  )
);

CREATE POLICY "Quote photos insert by quote participants"
ON public.quote_photos
FOR INSERT
TO authenticated
WITH CHECK (
  uploaded_by_user_id = public.current_app_user_id()
  AND EXISTS (
    SELECT 1 FROM public.quotes q
    WHERE q.id = quote_photos.quote_id
      AND (
        q.client_user_id = public.current_app_user_id()
        OR q.workshop_id IN (
          SELECT users.workshop_id FROM public.users
          WHERE users.auth_user_id = auth.uid() AND users.workshop_id IS NOT NULL
        )
        OR public.has_role(auth.uid(), 'admin'::public.app_role)
      )
  )
);

CREATE POLICY "Quote photos delete by uploader or workshop staff"
ON public.quote_photos
FOR DELETE
TO authenticated
USING (
  uploaded_by_user_id = public.current_app_user_id()
  OR EXISTS (
    SELECT 1 FROM public.quotes q
    WHERE q.id = quote_photos.quote_id
      AND (
        q.workshop_id IN (
          SELECT users.workshop_id FROM public.users
          WHERE users.auth_user_id = auth.uid() AND users.workshop_id IS NOT NULL
        )
        OR public.has_role(auth.uid(), 'admin'::public.app_role)
      )
  )
);

ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = public, pgmq;
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = public, pgmq;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = public, pgmq;
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = public, pgmq;