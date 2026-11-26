ALTER PUBLICATION supabase_realtime ADD TABLE public.listing_messages;
ALTER TABLE public.listing_messages REPLICA IDENTITY FULL;