
-- Alertas com som
ALTER TABLE public.obd_alerts
  ADD COLUMN IF NOT EXISTS audible boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sound_type text NOT NULL DEFAULT 'beep';

-- Compartilhar snapshot OBD com a oficina no orçamento
ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS obd_snapshot_json jsonb;

-- Anexar relatório OBD em mensagem do chat
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS obd_snapshot_json jsonb;
