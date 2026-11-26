ALTER TABLE public.quotes DROP CONSTRAINT IF EXISTS quotes_status_check;
ALTER TABLE public.quotes ADD CONSTRAINT quotes_status_check
  CHECK (status = ANY (ARRAY[
    'requested'::text,
    'in_preparation'::text,
    'draft'::text,
    'sent'::text,
    'viewed'::text,
    'approved'::text,
    'rejected'::text,
    'revision_requested'::text,
    'expired'::text,
    'cancelled'::text
  ]));