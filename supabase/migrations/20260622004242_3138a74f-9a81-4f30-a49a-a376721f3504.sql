
-- 1) obd_sessions
CREATE TABLE public.obd_sessions (
  id BIGSERIAL PRIMARY KEY,
  user_vehicle_id INTEGER NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  vin TEXT,
  protocol TEXT,
  dtcs JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX obd_sessions_vehicle_idx ON public.obd_sessions(user_vehicle_id, started_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_sessions TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.obd_sessions_id_seq TO authenticated;
GRANT ALL ON public.obd_sessions TO service_role;
GRANT ALL ON SEQUENCE public.obd_sessions_id_seq TO service_role;

ALTER TABLE public.obd_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "obd_sessions owner or admin select" ON public.obd_sessions
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.user_vehicles v
      JOIN public.users u ON u.id = v.user_id
      WHERE v.id = obd_sessions.user_vehicle_id AND u.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "obd_sessions owner or admin insert" ON public.obd_sessions
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.user_vehicles v
      JOIN public.users u ON u.id = v.user_id
      WHERE v.id = obd_sessions.user_vehicle_id AND u.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "obd_sessions owner or admin update" ON public.obd_sessions
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.user_vehicles v
      JOIN public.users u ON u.id = v.user_id
      WHERE v.id = obd_sessions.user_vehicle_id AND u.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "obd_sessions owner or admin delete" ON public.obd_sessions
  FOR DELETE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.user_vehicles v
      JOIN public.users u ON u.id = v.user_id
      WHERE v.id = obd_sessions.user_vehicle_id AND u.auth_user_id = auth.uid()
    )
  );

CREATE TRIGGER obd_sessions_set_updated_at
  BEFORE UPDATE ON public.obd_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2) obd_samples
CREATE TABLE public.obd_samples (
  id BIGSERIAL PRIMARY KEY,
  session_id BIGINT NOT NULL REFERENCES public.obd_sessions(id) ON DELETE CASCADE,
  ts TIMESTAMPTZ NOT NULL DEFAULT now(),
  pid TEXT NOT NULL,
  value_num NUMERIC,
  value_text TEXT
);
CREATE INDEX obd_samples_session_idx ON public.obd_samples(session_id, ts);
CREATE INDEX obd_samples_pid_idx ON public.obd_samples(session_id, pid);

GRANT SELECT, INSERT, DELETE ON public.obd_samples TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.obd_samples_id_seq TO authenticated;
GRANT ALL ON public.obd_samples TO service_role;
GRANT ALL ON SEQUENCE public.obd_samples_id_seq TO service_role;

ALTER TABLE public.obd_samples ENABLE ROW LEVEL SECURITY;

CREATE POLICY "obd_samples owner or admin select" ON public.obd_samples
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.obd_sessions s
      JOIN public.user_vehicles v ON v.id = s.user_vehicle_id
      JOIN public.users u ON u.id = v.user_id
      WHERE s.id = obd_samples.session_id AND u.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "obd_samples owner or admin insert" ON public.obd_samples
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.obd_sessions s
      JOIN public.user_vehicles v ON v.id = s.user_vehicle_id
      JOIN public.users u ON u.id = v.user_id
      WHERE s.id = obd_samples.session_id AND u.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "obd_samples owner or admin delete" ON public.obd_samples
  FOR DELETE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.obd_sessions s
      JOIN public.user_vehicles v ON v.id = s.user_vehicle_id
      JOIN public.users u ON u.id = v.user_id
      WHERE s.id = obd_samples.session_id AND u.auth_user_id = auth.uid()
    )
  );

-- 3) obd_dtc_catalog
CREATE TABLE public.obd_dtc_catalog (
  code TEXT PRIMARY KEY,
  description_pt TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.obd_dtc_catalog TO authenticated;
GRANT ALL ON public.obd_dtc_catalog TO service_role;

ALTER TABLE public.obd_dtc_catalog ENABLE ROW LEVEL SECURITY;

CREATE POLICY "obd_dtc_catalog read" ON public.obd_dtc_catalog
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "obd_dtc_catalog admin write" ON public.obd_dtc_catalog
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Seed: alguns dos códigos P genéricos mais comuns
INSERT INTO public.obd_dtc_catalog (code, description_pt, severity) VALUES
  ('P0100','Circuito do sensor de fluxo de ar (MAF) - mau funcionamento','medium'),
  ('P0101','Sensor MAF - faixa/desempenho fora do esperado','medium'),
  ('P0102','Sensor MAF - sinal de entrada baixo','medium'),
  ('P0103','Sensor MAF - sinal de entrada alto','medium'),
  ('P0110','Circuito do sensor de temperatura do ar de admissão','low'),
  ('P0115','Circuito do sensor de temperatura do líquido de arrefecimento','medium'),
  ('P0117','Sensor de temperatura do líquido de arrefecimento - sinal baixo','medium'),
  ('P0118','Sensor de temperatura do líquido de arrefecimento - sinal alto','medium'),
  ('P0120','Circuito do sensor de posição da borboleta/pedal A','medium'),
  ('P0128','Temperatura do líquido de arrefecimento abaixo do esperado para regulação','low'),
  ('P0130','Sensor de oxigênio (banco 1, sensor 1) - mau funcionamento','medium'),
  ('P0131','Sensor de oxigênio (banco 1, sensor 1) - sinal baixo','medium'),
  ('P0132','Sensor de oxigênio (banco 1, sensor 1) - sinal alto','medium'),
  ('P0133','Sensor de oxigênio (banco 1, sensor 1) - resposta lenta','medium'),
  ('P0134','Sensor de oxigênio (banco 1, sensor 1) - sem atividade','medium'),
  ('P0135','Sensor de oxigênio (banco 1, sensor 1) - aquecedor com defeito','medium'),
  ('P0136','Sensor de oxigênio (banco 1, sensor 2) - mau funcionamento','medium'),
  ('P0137','Sensor de oxigênio (banco 1, sensor 2) - sinal baixo','medium'),
  ('P0138','Sensor de oxigênio (banco 1, sensor 2) - sinal alto','medium'),
  ('P0141','Sensor de oxigênio (banco 1, sensor 2) - aquecedor com defeito','medium'),
  ('P0171','Sistema com mistura pobre (banco 1)','medium'),
  ('P0172','Sistema com mistura rica (banco 1)','medium'),
  ('P0174','Sistema com mistura pobre (banco 2)','medium'),
  ('P0175','Sistema com mistura rica (banco 2)','medium'),
  ('P0200','Circuito do injetor - mau funcionamento','high'),
  ('P0201','Injetor cilindro 1 - circuito aberto','high'),
  ('P0202','Injetor cilindro 2 - circuito aberto','high'),
  ('P0203','Injetor cilindro 3 - circuito aberto','high'),
  ('P0204','Injetor cilindro 4 - circuito aberto','high'),
  ('P0217','Motor superaquecido','high'),
  ('P0218','Temperatura da transmissão alta','high'),
  ('P0300','Falha de combustão aleatória/múltiplos cilindros','high'),
  ('P0301','Falha de combustão detectada no cilindro 1','high'),
  ('P0302','Falha de combustão detectada no cilindro 2','high'),
  ('P0303','Falha de combustão detectada no cilindro 3','high'),
  ('P0304','Falha de combustão detectada no cilindro 4','high'),
  ('P0305','Falha de combustão detectada no cilindro 5','high'),
  ('P0306','Falha de combustão detectada no cilindro 6','high'),
  ('P0325','Sensor de detonação 1 - circuito (banco 1)','medium'),
  ('P0335','Sensor de posição do virabrequim A - circuito','high'),
  ('P0340','Sensor de posição do comando de válvulas - circuito','medium'),
  ('P0401','Recirculação de gases (EGR) - fluxo insuficiente','medium'),
  ('P0402','Recirculação de gases (EGR) - fluxo excessivo','medium'),
  ('P0420','Eficiência do catalisador abaixo do limite (banco 1)','medium'),
  ('P0430','Eficiência do catalisador abaixo do limite (banco 2)','medium'),
  ('P0440','Sistema de controle de emissões evaporativas - falha','low'),
  ('P0442','Vazamento pequeno no sistema EVAP','low'),
  ('P0455','Vazamento grande no sistema EVAP (tampa do tanque)','low'),
  ('P0500','Sensor de velocidade do veículo - mau funcionamento','high'),
  ('P0505','Controle de marcha lenta - mau funcionamento','medium'),
  ('P0506','Marcha lenta abaixo do esperado','medium'),
  ('P0507','Marcha lenta acima do esperado','medium'),
  ('P0562','Tensão do sistema baixa','high'),
  ('P0563','Tensão do sistema alta','high'),
  ('P0600','Erro de comunicação no link serial','medium'),
  ('P0700','Mau funcionamento no sistema de controle da transmissão','high')
ON CONFLICT (code) DO NOTHING;
