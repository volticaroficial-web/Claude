
-- Aprovação manual do admin para anúncios (oficinas/serviços/etc.)
ALTER TABLE public.workshops
  ADD COLUMN IF NOT EXISTS admin_approved boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS admin_approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_rejection_reason text;

-- Anúncios já ativos ou criados pelo admin ficam aprovados retroativamente,
-- para não sumirem do marketplace ao publicarmos esta mudança.
UPDATE public.workshops
   SET admin_approved = true,
       admin_approved_at = COALESCE(admin_approved_at, now())
 WHERE admin_approved = false
   AND (is_admin_created = true OR subscription_status = 'active' OR verified = true);

CREATE INDEX IF NOT EXISTS idx_workshops_admin_approved
  ON public.workshops (admin_approved, subscription_status);

CREATE INDEX IF NOT EXISTS idx_workshops_owner_user_id
  ON public.workshops (owner_user_id);

-- Garante que o dono possa listar/editar seus próprios anúncios via RLS quando
-- usarmos o cliente autenticado. (Hoje as APIs usam service_role, mas isso
-- prepara o caminho para futuras consultas via cliente do usuário.)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'workshops'
       AND policyname = 'Owners can manage their own workshops'
  ) THEN
    CREATE POLICY "Owners can manage their own workshops"
      ON public.workshops
      FOR ALL
      TO authenticated
      USING (owner_user_id = public.current_app_user_id())
      WITH CHECK (owner_user_id = public.current_app_user_id());
  END IF;
END $$;
