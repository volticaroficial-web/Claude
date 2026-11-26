ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.messages      ADD COLUMN IF NOT EXISTS user_id uuid;
CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON public.conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_user_id      ON public.messages(user_id);

DROP POLICY IF EXISTS "Auth manage conversations" ON public.conversations;
DROP POLICY IF EXISTS "Auth manage messages"      ON public.messages;

CREATE POLICY "Owner select conversations" ON public.conversations
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Owner insert conversations" ON public.conversations
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Owner update conversations" ON public.conversations
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Owner delete conversations" ON public.conversations
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE POLICY "Owner select messages" ON public.messages
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Owner insert messages" ON public.messages
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Owner update messages" ON public.messages
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Owner delete messages" ON public.messages
  FOR DELETE TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Public read users basic" ON public.users;
CREATE POLICY "Users read self" ON public.users
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE VIEW public.public_user_profiles
  WITH (security_invoker = false) AS
  SELECT id, auth_user_id, name, workshop_id FROM public.users;
GRANT SELECT ON public.public_user_profiles TO anon, authenticated;

DROP POLICY IF EXISTS "Owner read vehicles" ON public.user_vehicles;
CREATE POLICY "Owner read vehicles" ON public.user_vehicles
  FOR SELECT TO authenticated
  USING (user_id = current_app_user_id() OR has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE VIEW public.shared_vehicles_public
  WITH (security_invoker = false) AS
  SELECT id, user_id, version_id, nickname, color, current_km, purchase_year,
         is_default, brand_text, model_text, share_token, created_at, updated_at
  FROM public.user_vehicles
  WHERE share_token IS NOT NULL;
GRANT SELECT ON public.shared_vehicles_public TO anon, authenticated;

DROP POLICY IF EXISTS "Vendor view listing msgs" ON public.listing_messages;
CREATE POLICY "Vendor view listing msgs" ON public.listing_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workshops w
      WHERE w.id = public.listing_messages.vendor_wp_id
        AND w.owner_user_id = current_app_user_id()
    )
  );
DROP POLICY IF EXISTS "Vendor update listing reply" ON public.listing_messages;
CREATE POLICY "Vendor update listing reply" ON public.listing_messages
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workshops w
      WHERE w.id = public.listing_messages.vendor_wp_id
        AND w.owner_user_id = current_app_user_id()
    )
  );

DROP POLICY IF EXISTS "Auth read workshops bucket" ON storage.objects;
CREATE POLICY "Auth read own workshops files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'workshops'
    AND (owner = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
  );