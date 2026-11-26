-- 1) Torna lat/lng opcionais (usuário pode cadastrar sem GPS; admin geocodifica depois)
ALTER TABLE public.charging_stations ALTER COLUMN lat DROP NOT NULL;
ALTER TABLE public.charging_stations ALTER COLUMN lng DROP NOT NULL;

-- 2) Público só vê eletropostos aprovados pelo admin (is_verified=true) ou importados do sistema.
-- Usuários continuam vendo os próprios cadastros via policy "Owner read own stations".
DROP POLICY IF EXISTS "Public read public stations" ON public.charging_stations;
CREATE POLICY "Public read verified stations"
  ON public.charging_stations
  FOR SELECT
  TO anon, authenticated
  USING (
    is_public = true
    AND (is_verified = true OR submitted_by_type = 'system')
  );