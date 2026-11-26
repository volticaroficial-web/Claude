
-- ─── Tabela de descobertas brutas (anônimas no agregado) ────────────
CREATE TABLE public.obd_pid_discoveries (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  vehicle_brand   text NOT NULL,
  vehicle_model   text,
  vehicle_year    int,
  vin_prefix      text,
  ecu_header      text NOT NULL,
  did_hex         text NOT NULL,
  response_raw    text NOT NULL,
  response_length int NOT NULL,
  value_observed  numeric,
  session_hash    text NOT NULL,
  submitted_by    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT obd_pid_disc_did_fmt CHECK (did_hex ~ '^[0-9A-F]{4}$'),
  CONSTRAINT obd_pid_disc_header_fmt CHECK (ecu_header ~ '^[0-9A-F]{3,8}$'),
  CONSTRAINT obd_pid_disc_brand_len CHECK (length(vehicle_brand) BETWEEN 2 AND 40)
);
CREATE INDEX idx_obd_pid_disc_brand ON public.obd_pid_discoveries (vehicle_brand, did_hex);
CREATE INDEX idx_obd_pid_disc_user ON public.obd_pid_discoveries (submitted_by, created_at DESC);
CREATE INDEX idx_obd_pid_disc_session ON public.obd_pid_discoveries (session_hash);

GRANT SELECT, INSERT, DELETE ON public.obd_pid_discoveries TO authenticated;
GRANT ALL ON public.obd_pid_discoveries TO service_role;

ALTER TABLE public.obd_pid_discoveries ENABLE ROW LEVEL SECURITY;

-- Usuário só vê e gerencia as próprias submissões
CREATE POLICY "users see own discoveries"
  ON public.obd_pid_discoveries FOR SELECT
  TO authenticated
  USING (submitted_by = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "users insert own discoveries"
  ON public.obd_pid_discoveries FOR INSERT
  TO authenticated
  WITH CHECK (submitted_by = auth.uid());

CREATE POLICY "users delete own discoveries"
  ON public.obd_pid_discoveries FOR DELETE
  TO authenticated
  USING (submitted_by = auth.uid());

-- Trigger anti-poluição: rejeita envios para marcas com catálogo validado
CREATE OR REPLACE FUNCTION public.reject_validated_brand_discovery()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF lower(NEW.vehicle_brand) = ANY(ARRAY[
    'tesla','hyundai','kia','bmw','vw','volkswagen','audi','porsche','nissan','skoda','seat'
  ]) THEN
    RAISE EXCEPTION 'Marca % já possui catálogo validado — descobertas não são aceitas para esta marca.', NEW.vehicle_brand
      USING ERRCODE = 'check_violation';
  END IF;
  -- Normaliza
  NEW.vehicle_brand := lower(trim(NEW.vehicle_brand));
  NEW.did_hex := upper(NEW.did_hex);
  NEW.ecu_header := upper(NEW.ecu_header);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_obd_pid_disc_validate
  BEFORE INSERT ON public.obd_pid_discoveries
  FOR EACH ROW EXECUTE FUNCTION public.reject_validated_brand_discovery();

-- ─── Tabela de agregados públicos ───────────────────────────────────
CREATE TABLE public.obd_pid_aggregates (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_brand         text NOT NULL,
  vehicle_model         text,
  did_hex               text NOT NULL,
  ecu_header            text NOT NULL,
  response_count        int NOT NULL DEFAULT 0,
  unique_vehicles_count int NOT NULL DEFAULT 0,
  value_min             numeric,
  value_max             numeric,
  value_mean            numeric,
  value_stddev          numeric,
  confidence            text NOT NULL DEFAULT 'insufficient',
  first_seen_at         timestamptz NOT NULL DEFAULT now(),
  last_seen_at          timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vehicle_brand, vehicle_model, did_hex, ecu_header)
);

CREATE INDEX idx_obd_pid_agg_brand ON public.obd_pid_aggregates (vehicle_brand);

GRANT SELECT ON public.obd_pid_aggregates TO authenticated;
GRANT ALL ON public.obd_pid_aggregates TO service_role;

ALTER TABLE public.obd_pid_aggregates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "aggregates readable by authenticated"
  ON public.obd_pid_aggregates FOR SELECT
  TO authenticated
  USING (true);

-- ─── Função de recálculo dos agregados (cron diário) ────────────────
CREATE OR REPLACE FUNCTION public.refresh_obd_pid_aggregates()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.obd_pid_aggregates (
    vehicle_brand, vehicle_model, did_hex, ecu_header,
    response_count, unique_vehicles_count,
    value_min, value_max, value_mean, value_stddev,
    confidence, first_seen_at, last_seen_at, updated_at
  )
  SELECT
    d.vehicle_brand,
    COALESCE(d.vehicle_model, ''),
    d.did_hex,
    d.ecu_header,
    COUNT(*),
    COUNT(DISTINCT COALESCE(d.vin_prefix, d.session_hash)),
    MIN(d.value_observed),
    MAX(d.value_observed),
    AVG(d.value_observed),
    COALESCE(STDDEV_POP(d.value_observed), 0),
    CASE
      WHEN COUNT(DISTINCT COALESCE(d.vin_prefix, d.session_hash)) >= 5
        AND COALESCE(NULLIF(AVG(d.value_observed),0), 1) <> 0
        AND COALESCE(STDDEV_POP(d.value_observed),0) / NULLIF(ABS(AVG(d.value_observed)),0) < 0.1
        THEN 'high'
      WHEN COUNT(DISTINCT COALESCE(d.vin_prefix, d.session_hash)) >= 3 THEN 'medium'
      WHEN COUNT(DISTINCT COALESCE(d.vin_prefix, d.session_hash)) >= 1 THEN 'low'
      ELSE 'insufficient'
    END,
    MIN(d.created_at),
    MAX(d.created_at),
    now()
  FROM public.obd_pid_discoveries d
  GROUP BY d.vehicle_brand, COALESCE(d.vehicle_model,''), d.did_hex, d.ecu_header
  ON CONFLICT (vehicle_brand, vehicle_model, did_hex, ecu_header)
  DO UPDATE SET
    response_count = EXCLUDED.response_count,
    unique_vehicles_count = EXCLUDED.unique_vehicles_count,
    value_min = EXCLUDED.value_min,
    value_max = EXCLUDED.value_max,
    value_mean = EXCLUDED.value_mean,
    value_stddev = EXCLUDED.value_stddev,
    confidence = EXCLUDED.confidence,
    last_seen_at = EXCLUDED.last_seen_at,
    updated_at = now();
END;
$$;

GRANT EXECUTE ON FUNCTION public.refresh_obd_pid_aggregates() TO service_role;
