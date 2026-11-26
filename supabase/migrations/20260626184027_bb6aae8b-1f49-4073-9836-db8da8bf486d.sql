
-- Goals
CREATE TABLE public.funding_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  target_amount numeric(12,2) NOT NULL CHECK (target_amount > 0),
  current_amount numeric(12,2) NOT NULL DEFAULT 0,
  sort_order int NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.funding_goals TO anon;
GRANT SELECT ON public.funding_goals TO authenticated;
GRANT ALL ON public.funding_goals TO service_role;

ALTER TABLE public.funding_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active goals" ON public.funding_goals
  FOR SELECT USING (active = true);
CREATE POLICY "Admins manage goals" ON public.funding_goals
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER funding_goals_updated_at BEFORE UPDATE ON public.funding_goals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Supporters
CREATE TABLE public.supporters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL,
  amount numeric(12,2),
  message text,
  anonymous boolean NOT NULL DEFAULT false,
  approved boolean NOT NULL DEFAULT false,
  contact text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.supporters TO anon;
GRANT SELECT, INSERT ON public.supporters TO authenticated;
GRANT ALL ON public.supporters TO service_role;

ALTER TABLE public.supporters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view approved supporters" ON public.supporters
  FOR SELECT USING (approved = true);
CREATE POLICY "Anyone can submit supporter entry" ON public.supporters
  FOR INSERT WITH CHECK (approved = false);
CREATE POLICY "Admins manage supporters" ON public.supporters
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER supporters_updated_at BEFORE UPDATE ON public.supporters
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed initial goals
INSERT INTO public.funding_goals (title, description, target_amount, sort_order) VALUES
  ('Integração OBD', 'Diagnóstico automotivo profissional com ELM327', 1800, 1),
  ('Aplicativo iOS', 'Versão nativa para iPhone na App Store', 4500, 2),
  ('IA especializada', 'Assistente automotivo treinado para EV/híbridos', 3200, 3),
  ('Monitoramento de bateria', 'SoH avançado e alertas preditivos', 2700, 4);
