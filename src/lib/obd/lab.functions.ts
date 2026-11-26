// Server functions do Laboratório OBD — envio anônimo de descobertas Mode 22
// e leitura dos agregados públicos.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const DiscoverySchema = z.object({
  didHex: z.string().regex(/^[0-9A-Fa-f]{4}$/),
  ecuHeader: z.string().regex(/^[0-9A-Fa-f]{3,8}$/),
  responseRaw: z.string().regex(/^[0-9A-Fa-f]{2,512}$/),
  responseLength: z.number().int().min(1).max(256),
  valueObserved: z.number().nullable(),
});

const SubmitInput = z.object({
  vehicleBrand: z.string().min(2).max(40),
  vehicleModel: z.string().max(80).nullable().optional(),
  vehicleYear: z.number().int().min(1990).max(2100).nullable().optional(),
  vinPrefix: z.string().max(8).nullable().optional(),
  sessionHash: z.string().min(8).max(128),
  discoveries: z.array(DiscoverySchema).min(1).max(1000),
});

const MAX_INSERTS_PER_DAY = 1000;

export const submitPidDiscoveries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SubmitInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Rate-limit por usuário (anti-spam)
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await supabase
      .from("obd_pid_discoveries")
      .select("id", { count: "exact", head: true })
      .eq("submitted_by", userId)
      .gte("created_at", since);
    if ((count ?? 0) >= MAX_INSERTS_PER_DAY) {
      return { accepted: 0, rejected: data.discoveries.length, reason: "rate_limited" as const };
    }

    const remaining = MAX_INSERTS_PER_DAY - (count ?? 0);
    const slice = data.discoveries.slice(0, remaining);

    const rows = slice.map((d) => ({
      vehicle_brand: data.vehicleBrand,
      vehicle_model: data.vehicleModel ?? null,
      vehicle_year: data.vehicleYear ?? null,
      vin_prefix: data.vinPrefix ?? null,
      ecu_header: d.ecuHeader,
      did_hex: d.didHex,
      response_raw: d.responseRaw,
      response_length: d.responseLength,
      value_observed: d.valueObserved,
      session_hash: data.sessionHash,
      submitted_by: userId,
    }));

    const { error, count: inserted } = await supabase
      .from("obd_pid_discoveries")
      .insert(rows, { count: "exact" });

    if (error) {
      // Marca bloqueada pelo trigger → erro claro
      if (error.message.toLowerCase().includes("catálogo validado")) {
        return { accepted: 0, rejected: data.discoveries.length, reason: "blocked_brand" as const };
      }
      throw new Error(error.message);
    }

    return {
      accepted: inserted ?? rows.length,
      rejected: data.discoveries.length - (inserted ?? rows.length),
      reason: "ok" as const,
    };
  });

const AggregatesInput = z.object({
  brand: z.string().min(2).max(40),
  model: z.string().max(80).nullable().optional(),
});

export type AggregateRow = {
  did_hex: string;
  ecu_header: string;
  response_count: number;
  unique_vehicles_count: number;
  value_min: number | null;
  value_max: number | null;
  value_mean: number | null;
  value_stddev: number | null;
  confidence: "high" | "medium" | "low" | "insufficient";
  first_seen_at: string;
  last_seen_at: string;
};

export const getBrandAggregates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => AggregatesInput.parse(d))
  .handler(async ({ data, context }): Promise<AggregateRow[]> => {
    const { supabase } = context;
    const brand = data.brand.toLowerCase().trim();
    let q = supabase
      .from("obd_pid_aggregates")
      .select("did_hex, ecu_header, response_count, unique_vehicles_count, value_min, value_max, value_mean, value_stddev, confidence, first_seen_at, last_seen_at")
      .eq("vehicle_brand", brand)
      .order("unique_vehicles_count", { ascending: false })
      .limit(500);
    if (data.model) q = q.eq("vehicle_model", data.model);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []) as unknown as AggregateRow[];
  });

const UserDiscInput = z.object({ limit: z.number().int().min(1).max(500).default(200) });

export const getMyDiscoveries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => UserDiscInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: rows, error } = await supabase
      .from("obd_pid_discoveries")
      .select("id, vehicle_brand, vehicle_model, did_hex, ecu_header, response_raw, response_length, value_observed, created_at")
      .eq("submitted_by", userId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const deleteMyDiscoveries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("obd_pid_discoveries")
      .delete()
      .eq("submitted_by", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
