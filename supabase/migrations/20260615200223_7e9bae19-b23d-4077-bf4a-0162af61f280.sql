CREATE TABLE IF NOT EXISTS public.ad_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('workshop','service','posto')),
  step text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ad_drafts_user ON public.ad_drafts(user_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ad_drafts TO authenticated;
GRANT ALL ON public.ad_drafts TO service_role;
ALTER TABLE public.ad_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their own drafts" ON public.ad_drafts FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER set_ad_drafts_updated_at BEFORE UPDATE ON public.ad_drafts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();