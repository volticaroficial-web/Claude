ALTER TABLE public.push_subscriptions ALTER COLUMN user_id DROP NOT NULL;

-- Um aparelho anônimo (sem conta) só pode ter uma linha por device_id.
CREATE UNIQUE INDEX IF NOT EXISTS push_subscriptions_anon_device_uidx
  ON public.push_subscriptions (device_id)
  WHERE user_id IS NULL AND device_id IS NOT NULL;

-- Índice para campanhas gerais (todos os aparelhos ativos).
CREATE INDEX IF NOT EXISTS push_subscriptions_active_provider_idx
  ON public.push_subscriptions (is_active, provider);

-- push_send_log passa a aceitar envios sem conta vinculada.
ALTER TABLE public.push_send_log ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.push_campaign_deliveries ALTER COLUMN user_id DROP NOT NULL;