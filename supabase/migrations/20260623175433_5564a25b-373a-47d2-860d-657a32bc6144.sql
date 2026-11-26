ALTER TABLE public.listing_messages ADD COLUMN IF NOT EXISTS obd_report_json jsonb;
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS obd_report_json jsonb;