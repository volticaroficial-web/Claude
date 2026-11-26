// Server functions do Laboratório Fase 2 — submissão de runs com estímulos
// e leitura das hipóteses de rótulo agregadas.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const SampleSchema = z.object({
  tMs: z.number().int().min(0).max(120_000),
  refValues: z.record(z.string().regex(/^[0-9A-Fa-f]{4}$/), z.number().finite()),
  candidateValues: z.record(z.string().regex(/^[0-9A-Fa-f]{3,8}:[0-9A-Fa-f]{4}$/), z.number().finite()),
});

const CandidateSchema = z.object({
  ecuHeader: z.string().regex(/^[0-9A-Fa-f]{3,8}$/),
  didHex: z.string().regex(/^[0-9A-Fa-f]{4}$/),
});

const SubmitRunInput = z.object({
  vehicleBrand: z.string().min(2).max(40),
  vehicleModel: z.string().max(80).nullable().optional(),
  vehicleYear: z.number().int().min(1990).max(2100).nullable().optional(),
  vinPrefix: z.string().max(8).nullable().optional(),
  sessionHash: z.string().min(8).max(128),
  stimulusType: z.enum(["idle", "accel_0_60", "ac_on", "headlights_on"]),
  durationMs: z.number().int().min(1000).max(120_000),
  refPidsUsed: z.array(z.string().regex(/^[0-9A-Fa-f]{4}$/)).min(1).max(20),
  candidatesUsed: z.array(CandidateSchema).min(1).max(200),
  samples: z.array(SampleSchema).min(5).max(1000),
});

const MAX_RUNS_PER_DAY = 50;

export const submitStimulusRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SubmitRunInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await supabase
      .from("obd_stimulus_runs")
      .select("id", { count: "exact", head: true })
      .eq("submitted_by", userId)
      .gte("created_at", since);
    if ((count ?? 0) >= MAX_RUNS_PER_DAY) {
      return { ok: false as const, reason: "rate_limited" as const };
    }

    const { data: run, error: runErr } = await supabase
      .from("obd_stimulus_runs")
      .insert({
        submitted_by: userId,
        vehicle_brand: data.vehicleBrand,
        vehicle_model: data.vehicleModel ?? null,
        vehicle_year: data.vehicleYear ?? null,
        vin_prefix: data.vinPrefix ?? null,
        session_hash: data.sessionHash,
        stimulus_type: data.stimulusType,
        duration_ms: data.durationMs,
        sample_count: data.samples.length,
        ref_pids_used: data.refPidsUsed,
        candidates_used: data.candidatesUsed,
      })
      .select("id")
      .single();

    if (runErr) {
      if (runErr.message.toLowerCase().includes("catálogo validado")) {
        return { ok: false as const, reason: "blocked_brand" as const };
      }
      throw new Error(runErr.message);
    }

    const sampleRows = data.samples.map((s) => ({
      run_id: run.id,
      t_ms: s.tMs,
      ref_values: s.refValues,
      candidate_values: s.candidateValues,
    }));

    // Insere em lotes de 200 para não estourar payload.
    for (let i = 0; i < sampleRows.length; i += 200) {
      const slice = sampleRows.slice(i, i + 200);
      const { error } = await supabase.from("obd_stimulus_samples").insert(slice);
      if (error) throw new Error(error.message);
    }

    return { ok: true as const, runId: run.id, sampleCount: sampleRows.length };
  });

const HypInput = z.object({
  brand: z.string().min(2).max(40),
  model: z.string().max(80).nullable().optional(),
});

export type HypothesisRow = {
  ecu_header: string;
  did_hex: string;
  reference_pid: string;
  suggested_label: string;
  correlation_r: number;
  sample_count: number;
  vehicles_count: number;
  stimulus_types: string[];
  confidence: "high" | "medium" | "low";
  updated_at: string;
};

export const getLabelHypotheses = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => HypInput.parse(d))
  .handler(async ({ data, context }): Promise<HypothesisRow[]> => {
    const { supabase } = context;
    let q = supabase
      .from("obd_pid_label_hypotheses")
      .select("ecu_header, did_hex, reference_pid, suggested_label, correlation_r, sample_count, vehicles_count, stimulus_types, confidence, updated_at")
      .eq("vehicle_brand", data.brand.toLowerCase().trim())
      .order("confidence", { ascending: false })
      .order("correlation_r", { ascending: false })
      .limit(500);
    if (data.model) q = q.eq("vehicle_model", data.model);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []) as unknown as HypothesisRow[];
  });
