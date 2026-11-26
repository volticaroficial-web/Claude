ALTER TABLE public.payments
  ALTER COLUMN workshop_id DROP NOT NULL;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'workshop',
  ADD COLUMN IF NOT EXISTS entity_ref text;

UPDATE public.payments
SET source = 'workshop'
WHERE source IS NULL OR source = '';

DROP POLICY IF EXISTS "Owner read payments" ON public.payments;
CREATE POLICY "Owner read payments"
ON public.payments
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR (
    workshop_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.workshops w
      WHERE w.id = payments.workshop_id
        AND w.owner_user_id = public.current_app_user_id()
    )
  )
);

CREATE INDEX IF NOT EXISTS payments_source_idx ON public.payments(source);
CREATE INDEX IF NOT EXISTS payments_entity_ref_idx ON public.payments(entity_ref);