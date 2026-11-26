-- Garante entrega completa do payload no Realtime (INSERT/UPDATE/DELETE)
ALTER TABLE public.user_notifications REPLICA IDENTITY FULL;

-- Adiciona ao publication do Realtime (idempotente)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'user_notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.user_notifications;
  END IF;
END $$;