
-- 1) obd_sessions: remove policy insegura e cria RPC validando o token
DROP POLICY IF EXISTS "Public read shared obd_sessions" ON public.obd_sessions;

CREATE OR REPLACE FUNCTION public.get_shared_obd_session(_token text)
RETURNS TABLE(
  id integer,
  started_at timestamp with time zone,
  ended_at timestamp with time zone,
  protocol text,
  vin text,
  dtcs jsonb,
  summary jsonb,
  share_expires_at timestamp with time zone
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id, s.started_at, s.ended_at, s.protocol, s.vin,
         to_jsonb(s.dtcs) AS dtcs,
         COALESCE(s.summary, '{}'::jsonb) AS summary,
         s.share_expires_at
  FROM public.obd_sessions s
  WHERE s.share_token = _token
    AND s.share_token IS NOT NULL
    AND (s.share_expires_at IS NULL OR s.share_expires_at > now())
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_shared_obd_session(text) TO anon, authenticated;

-- 2) obd_samples: remove policy insegura e cria RPC validando o token
DROP POLICY IF EXISTS "Public read shared obd_samples" ON public.obd_samples;

CREATE OR REPLACE FUNCTION public.get_shared_obd_samples(_token text, _pid text, _limit integer DEFAULT 400)
RETURNS TABLE(ts timestamp with time zone, value_num numeric)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sa.ts, sa.value_num
  FROM public.obd_samples sa
  JOIN public.obd_sessions s ON s.id = sa.session_id
  WHERE s.share_token = _token
    AND s.share_token IS NOT NULL
    AND (s.share_expires_at IS NULL OR s.share_expires_at > now())
    AND sa.pid = upper(_pid)
    AND sa.value_num IS NOT NULL
  ORDER BY sa.ts ASC
  LIMIT GREATEST(LEAST(_limit, 1000), 20);
$$;

GRANT EXECUTE ON FUNCTION public.get_shared_obd_samples(text, text, integer) TO anon, authenticated;

-- 3) obd_passport_events: remove policy insegura e cria RPC validando o token
DROP POLICY IF EXISTS "Public read by share token" ON public.obd_passport_events;

CREATE OR REPLACE FUNCTION public.get_shared_passport_events(_token text)
RETURNS SETOF public.obd_passport_events
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.*
  FROM public.obd_passport_events e
  JOIN public.user_vehicles v ON v.id = e.user_vehicle_id
  WHERE v.share_token = _token
    AND v.share_token IS NOT NULL
  ORDER BY e.created_at DESC
  LIMIT 500;
$$;

GRANT EXECUTE ON FUNCTION public.get_shared_passport_events(text) TO anon, authenticated;

-- 4) reviews: remove policy pública. Todas as leituras já usam service-role (admin), então a policy só servia para expor author_email.
DROP POLICY IF EXISTS "Public read reviews" ON public.reviews;

-- 5) Fixa search_path das 4 funções de e-mail
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = public, pgmq;
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = public, pgmq;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = public, pgmq;
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = public, pgmq;
