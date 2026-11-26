
ALTER TABLE public.obd_sessions
  ADD COLUMN IF NOT EXISTS share_token text UNIQUE,
  ADD COLUMN IF NOT EXISTS share_expires_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_obd_sessions_share_token ON public.obd_sessions(share_token) WHERE share_token IS NOT NULL;

-- Política pública (anon) de leitura somente quando há token de compartilhamento válido.
DROP POLICY IF EXISTS "Public read shared obd_sessions" ON public.obd_sessions;
CREATE POLICY "Public read shared obd_sessions"
  ON public.obd_sessions
  FOR SELECT
  TO anon, authenticated
  USING (share_token IS NOT NULL AND (share_expires_at IS NULL OR share_expires_at > now()));

DROP POLICY IF EXISTS "Public read shared obd_samples" ON public.obd_samples;
CREATE POLICY "Public read shared obd_samples"
  ON public.obd_samples
  FOR SELECT
  TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.obd_sessions s
    WHERE s.id = obd_samples.session_id
      AND s.share_token IS NOT NULL
      AND (s.share_expires_at IS NULL OR s.share_expires_at > now())
  ));

GRANT SELECT ON public.obd_sessions TO anon;
GRANT SELECT ON public.obd_samples TO anon;
