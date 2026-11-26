
-- =============================================================================
-- Laboratório OBD — Fase 2 (Captura por Estímulo Guiado)
-- =============================================================================

-- 1) RUNS: cada execução de estímulo (idle/accel_0_60/ac_on/headlights_on)
CREATE TABLE public.obd_stimulus_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  submitted_by UUID NOT NULL,
  vehicle_brand TEXT NOT NULL,
  vehicle_model TEXT,
  vehicle_year INT,
  vin_prefix TEXT,
  stimulus_type TEXT NOT NULL CHECK (stimulus_type IN ('idle','accel_0_60','ac_on','headlights_on')),
  session_hash TEXT NOT NULL,
  duration_ms INT NOT NULL,
  sample_count INT NOT NULL DEFAULT 0,
  ref_pids_used TEXT[] NOT NULL DEFAULT '{}',
  candidates_used JSONB NOT NULL DEFAULT '[]'::jsonb,  -- [{ecu_header, did_hex}]
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_stim_runs_brand_model ON public.obd_stimulus_runs(vehicle_brand, vehicle_model);
CREATE INDEX idx_stim_runs_user ON public.obd_stimulus_runs(submitted_by);
CREATE INDEX idx_stim_runs_type ON public.obd_stimulus_runs(stimulus_type);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.obd_stimulus_runs TO authenticated;
GRANT ALL ON public.obd_stimulus_runs TO service_role;
ALTER TABLE public.obd_stimulus_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own runs visible" ON public.obd_stimulus_runs
  FOR SELECT TO authenticated USING (submitted_by = auth.uid());
CREATE POLICY "insert own runs" ON public.obd_stimulus_runs
  FOR INSERT TO authenticated WITH CHECK (submitted_by = auth.uid());
CREATE POLICY "delete own runs" ON public.obd_stimulus_runs
  FOR DELETE TO authenticated USING (submitted_by = auth.uid());

-- Bloqueia marca validada (mesma regra de discoveries)
CREATE TRIGGER trg_reject_validated_brand_run
  BEFORE INSERT ON public.obd_stimulus_runs
  FOR EACH ROW EXECUTE FUNCTION public.reject_validated_brand_discovery();

-- 2) SAMPLES: série temporal de cada run (5Hz)
CREATE TABLE public.obd_stimulus_samples (
  id BIGSERIAL PRIMARY KEY,
  run_id UUID NOT NULL REFERENCES public.obd_stimulus_runs(id) ON DELETE CASCADE,
  t_ms INT NOT NULL,
  ref_values JSONB NOT NULL,        -- { "010C": 1850, "010D": 0, ... }
  candidate_values JSONB NOT NULL   -- { "7E0:F1A3": 12345, ... }
);

CREATE INDEX idx_stim_samples_run ON public.obd_stimulus_samples(run_id);

GRANT SELECT, INSERT, DELETE ON public.obd_stimulus_samples TO authenticated;
GRANT ALL ON public.obd_stimulus_samples TO service_role;
ALTER TABLE public.obd_stimulus_samples ENABLE ROW LEVEL SECURITY;

CREATE POLICY "samples follow run" ON public.obd_stimulus_samples
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.obd_stimulus_runs r WHERE r.id = run_id AND r.submitted_by = auth.uid())
  );
CREATE POLICY "insert samples for own run" ON public.obd_stimulus_samples
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM public.obd_stimulus_runs r WHERE r.id = run_id AND r.submitted_by = auth.uid())
  );

-- 3) HIPÓTESES DE RÓTULO: agregado público (output do cron)
CREATE TABLE public.obd_pid_label_hypotheses (
  id BIGSERIAL PRIMARY KEY,
  vehicle_brand TEXT NOT NULL,
  vehicle_model TEXT NOT NULL DEFAULT '',
  ecu_header TEXT NOT NULL,
  did_hex TEXT NOT NULL,
  reference_pid TEXT NOT NULL,         -- ex. "010C" (RPM)
  suggested_label TEXT NOT NULL,       -- ex. "RPM-correlated"
  correlation_r NUMERIC(5,3) NOT NULL,
  sample_count INT NOT NULL,
  vehicles_count INT NOT NULL,
  stimulus_types TEXT[] NOT NULL DEFAULT '{}',
  confidence TEXT NOT NULL CHECK (confidence IN ('high','medium','low')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (vehicle_brand, vehicle_model, ecu_header, did_hex, reference_pid)
);

CREATE INDEX idx_hyp_brand_model ON public.obd_pid_label_hypotheses(vehicle_brand, vehicle_model);
CREATE INDEX idx_hyp_confidence ON public.obd_pid_label_hypotheses(confidence);

GRANT SELECT ON public.obd_pid_label_hypotheses TO authenticated;
GRANT ALL ON public.obd_pid_label_hypotheses TO service_role;
ALTER TABLE public.obd_pid_label_hypotheses ENABLE ROW LEVEL SECURITY;

-- Público (read-only) para todos autenticados — agregado anônimo
CREATE POLICY "hypotheses public read" ON public.obd_pid_label_hypotheses
  FOR SELECT TO authenticated USING (true);

-- 4) FUNÇÃO DE AGREGAÇÃO (Pearson r por (run, candidato, ref_pid))
-- Critério v1: r ≥ 0.90 + ≥ 5 veículos → high; r ≥ 0.85 + ≥ 3 veículos → medium; resto low.
CREATE OR REPLACE FUNCTION public.refresh_obd_pid_label_hypotheses()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  WITH expanded AS (
    SELECT
      r.vehicle_brand,
      COALESCE(r.vehicle_model,'') AS vehicle_model,
      r.id AS run_id,
      r.stimulus_type,
      COALESCE(r.vin_prefix, r.session_hash) AS vehicle_key,
      s.t_ms,
      ref_kv.key AS ref_pid,
      (ref_kv.value)::text::numeric AS ref_value,
      cand_kv.key AS candidate_key,   -- "ECUHEADER:DIDHEX"
      (cand_kv.value)::text::numeric AS cand_value
    FROM public.obd_stimulus_samples s
    JOIN public.obd_stimulus_runs r ON r.id = s.run_id
    CROSS JOIN LATERAL jsonb_each(s.ref_values) AS ref_kv
    CROSS JOIN LATERAL jsonb_each(s.candidate_values) AS cand_kv
    WHERE jsonb_typeof(ref_kv.value) = 'number'
      AND jsonb_typeof(cand_kv.value) = 'number'
  ),
  per_run AS (
    SELECT
      vehicle_brand, vehicle_model, run_id, stimulus_type, vehicle_key,
      ref_pid, candidate_key,
      CORR(ref_value, cand_value) AS r,
      COUNT(*) AS n
    FROM expanded
    GROUP BY vehicle_brand, vehicle_model, run_id, stimulus_type, vehicle_key, ref_pid, candidate_key
    HAVING COUNT(*) >= 10
  ),
  per_pid AS (
    SELECT
      vehicle_brand,
      vehicle_model,
      split_part(candidate_key, ':', 1) AS ecu_header,
      split_part(candidate_key, ':', 2) AS did_hex,
      ref_pid,
      AVG(ABS(r)) AS avg_r,
      SUM(n)::int AS sample_count,
      COUNT(DISTINCT vehicle_key)::int AS vehicles_count,
      array_agg(DISTINCT stimulus_type) AS stimulus_types
    FROM per_run
    WHERE r IS NOT NULL AND ABS(r) >= 0.80
    GROUP BY vehicle_brand, vehicle_model, ecu_header, did_hex, ref_pid
  )
  INSERT INTO public.obd_pid_label_hypotheses (
    vehicle_brand, vehicle_model, ecu_header, did_hex, reference_pid,
    suggested_label, correlation_r, sample_count, vehicles_count,
    stimulus_types, confidence, updated_at
  )
  SELECT
    vehicle_brand, vehicle_model, ecu_header, did_hex, ref_pid,
    CASE ref_pid
      WHEN '010C' THEN 'Correlaciona com RPM (motor)'
      WHEN '010D' THEN 'Correlaciona com velocidade'
      WHEN '0111' THEN 'Correlaciona com posição do acelerador'
      WHEN '0142' THEN 'Correlaciona com tensão 12V'
      WHEN '0105' THEN 'Correlaciona com temperatura do líquido'
      WHEN '0143' THEN 'Correlaciona com carga absoluta'
      ELSE 'Correlaciona com ' || ref_pid
    END,
    ROUND(avg_r::numeric, 3),
    sample_count,
    vehicles_count,
    stimulus_types,
    CASE
      WHEN avg_r >= 0.90 AND vehicles_count >= 5 THEN 'high'
      WHEN avg_r >= 0.85 AND vehicles_count >= 3 THEN 'medium'
      ELSE 'low'
    END,
    now()
  FROM per_pid
  ON CONFLICT (vehicle_brand, vehicle_model, ecu_header, did_hex, reference_pid)
  DO UPDATE SET
    suggested_label = EXCLUDED.suggested_label,
    correlation_r = EXCLUDED.correlation_r,
    sample_count = EXCLUDED.sample_count,
    vehicles_count = EXCLUDED.vehicles_count,
    stimulus_types = EXCLUDED.stimulus_types,
    confidence = EXCLUDED.confidence,
    updated_at = now();
END;
$$;
