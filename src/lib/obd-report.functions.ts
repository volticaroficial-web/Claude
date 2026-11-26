import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { ObdReportPayload } from "@/components/obd-pro/obd-report-card";

const Input = z.object({ vehicleId: z.number() });

/**
 * Monta o payload completo do relatório OBD2 para um veículo do usuário autenticado.
 * Inclui dados manuais (cadastro, manutenções) e dados extraídos do OBD (última sessão,
 * DTCs, leituras, health score).
 */
export const buildObdReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }): Promise<ObdReportPayload> => {
    const { supabase } = context;

    const { data: v } = await supabase
      .from("user_vehicles")
      .select("id,nickname,color,current_km,purchase_year,brand_text,model_text,version_id")
      .eq("id", data.vehicleId)
      .maybeSingle();
    if (!v) throw new Error("Veículo não encontrado");

    let year: number | null = v.purchase_year ?? null;
    if (v.version_id) {
      const { data: ver } = await supabase.from("vehicle_versions").select("year").eq("id", v.version_id).maybeSingle();
      year = ver?.year ?? year;
    }

    const { data: session } = await supabase
      .from("obd_sessions")
      .select("id,started_at,vin,protocol,dtcs,summary")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: services } = await supabase
      .from("service_records")
      .select("title,serviced_at,km_at_service")
      .eq("user_vehicle_id", data.vehicleId)
      .order("serviced_at", { ascending: false })
      .limit(8);

    const { count: expensesCount } = await supabase
      .from("vehicle_expenses")
      .select("*", { count: "exact", head: true })
      .eq("user_vehicle_id", data.vehicleId);

    // Health score (best-effort, sem importação circular)
    let healthScore: number | null = null;
    try {
      const { data: scoreRow } = await supabase
        .from("obd_insights_daily")
        .select("score")
        .eq("user_vehicle_id", data.vehicleId)
        .order("day", { ascending: false })
        .limit(1)
        .maybeSingle();
      const sc = scoreRow as { score?: number } | null;
      healthScore = sc?.score ?? null;
    } catch { /* ignore */ }

    const summary = (session?.summary ?? {}) as Record<string, { value?: number; unit?: string; label?: string }>;
    const readings: Record<string, { value?: number | string; unit?: string; label?: string }> = {};
    for (const [k, val] of Object.entries(summary)) {
      if (k === "tag" || !val || typeof val !== "object") continue;
      readings[k] = { value: val.value, unit: val.unit, label: val.label };
    }

    return {
      kind: "obd_full_report",
      generated_at: new Date().toISOString(),
      vehicle: {
        brand: v.brand_text ?? null,
        model: v.model_text ?? null,
        year,
        color: v.color ?? null,
        nickname: v.nickname ?? null,
        current_km: v.current_km ?? null,
        plate: null,
      },
      manual_data: {
        purchase_year: v.purchase_year ?? null,
        service_records: (services ?? []).map((s) => ({
          title: s.title ?? "Serviço",
          date: s.serviced_at ?? undefined,
          km: s.km_at_service ?? null,
        })),
        expenses_count: expensesCount ?? 0,
      },
      obd_data: {
        vin: session?.vin ?? null,
        protocol: session?.protocol ?? null,
        health_score: healthScore,
        dtcs: (session?.dtcs as string[] | null) ?? [],
        last_session_at: session?.started_at ?? null,
        readings,
      },
    };
  });

/**
 * Server fn alternativa: lista os veículos do usuário autenticado com sessões OBD,
 * útil para o picker no botão "Enviar relatório".
 */
export const listVehiclesWithObd = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("user_vehicles")
      .select("id,nickname,brand_text,model_text")
      .order("created_at", { ascending: false });
    return data ?? [];
  });
