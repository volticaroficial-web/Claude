CREATE TABLE public.push_send_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  subscription_id uuid,
  platform text,
  provider text,
  token_prefix text,
  ok boolean NOT NULL DEFAULT false,
  http_status integer,
  error text,
  title text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.push_send_log TO authenticated;
GRANT ALL ON public.push_send_log TO service_role;
ALTER TABLE public.push_send_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own or admin read push send log" ON public.push_send_log
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE INDEX idx_push_send_log_user_created ON public.push_send_log (user_id, created_at DESC);

CREATE TABLE public.conversation_email_state (
  conversation_key text PRIMARY KEY,
  first_email_sent_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.conversation_email_state TO service_role;
ALTER TABLE public.conversation_email_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin read conversation email state" ON public.conversation_email_state
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));