
-- Etapa 1: Observabilidade de push notifications
-- Tabela que registra TODA tentativa de registro de aparelho (sucesso ou falha),
-- para que o painel admin mostre por que um celular não apareceu como conectado.

CREATE TABLE IF NOT EXISTS public.push_register_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NULL,                -- auth.uid() quando logado
  email TEXT NULL,                  -- email do usuário, se conhecido
  platform TEXT NULL,               -- 'ios' | 'android' | 'web'
  provider TEXT NULL,               -- 'fcm' | 'apns' | 'web'
  permission TEXT NULL,             -- 'granted' | 'denied' | 'prompt' | etc
  step TEXT NOT NULL,               -- 'permission' | 'token' | 'save' | 'verify'
  status TEXT NOT NULL,             -- 'ok' | 'fail' | 'skipped'
  reason TEXT NULL,                 -- mensagem de erro / motivo
  token_prefix TEXT NULL,           -- 12 primeiros chars do token (id seguro)
  user_agent TEXT NULL,
  app_build TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.push_register_attempts TO authenticated;
GRANT ALL ON public.push_register_attempts TO service_role;

ALTER TABLE public.push_register_attempts ENABLE ROW LEVEL SECURITY;

-- Cada usuário pode inserir sua própria tentativa (ou anônima quando user_id é null
-- ainda não estamos logados — nesse caso o insert vai vir via server function admin).
CREATE POLICY "users insert own attempts"
  ON public.push_register_attempts
  FOR INSERT TO authenticated
  WITH CHECK (user_id IS NULL OR auth.uid() = user_id);

CREATE POLICY "users read own attempts"
  ON public.push_register_attempts
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE INDEX IF NOT EXISTS idx_push_attempts_user ON public.push_register_attempts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_push_attempts_created ON public.push_register_attempts(created_at DESC);
