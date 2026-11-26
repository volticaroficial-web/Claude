// Histórico de SoH (State of Health) do pacote HV — gráfico de degradação.
// REGRA INVIOLÁVEL (mem://constraints/obd-seriousness):
//   Só plota pontos REALMENTE lidos da ECU e persistidos em obd_samples.
//   Sem extrapolação, sem dados inventados, sem fallback fictício.
//
// Fonte: leituras Mode 22 com label "SoH" do catálogo público da marca,
// gravadas em obd_samples pela função probeObdMode22() durante uma sessão real.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { brandFromText, type BrandKey } from "@/lib/obd/manufacturer-protocols";
import { MODE22_BRAND_CATALOG, entryTier } from "@/lib/obd/mode22-catalog";

const Input = z.object({ vehicleId: z.number().int() });

export type SohPoint = {
  ts: string;        // ISO timestamp
  value: number;     // %
  tier: "official" | "community";
};

export type SohHistoryResult = {
  series: SohPoint[];                    // Pontos brutos, mais antigo → mais novo
  monthly: Array<{ month: string; avg: number; samples: number }>; // Agregado por mês YYYY-MM
  brand: BrandKey | null;
  brandLabel: string | null;
  sohCommands: string[];                  // Quais cmds Mode 22 foram considerados
  totalSamples: number;
  firstAt: string | null;
  lastAt: string | null;
  projectedEndOfLife: string | null;      // ISO month em que projeção atinge 70%
  yearlyDegradationPct: number | null;    // Taxa anual via regressão linear simples
};

export const getSohHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }): Promise<SohHistoryResult> => {
    const { supabase } = context;

    // 1) Resolve marca → identifica quais cmds Mode 22 representam SoH para esse carro.
    const { data: vehicle } = await supabase
      .from("user_vehicles")
      .select("brand_text")
      .eq("id", data.vehicleId)
      .maybeSingle();
    const brandText = vehicle?.brand_text ?? null;
    const brand = brandFromText(brandText);

    const sohEntries = brand
      ? (MODE22_BRAND_CATALOG[brand] ?? []).filter((e) => /SoH/i.test(e.label))
      : [];
    const sohCommands = Array.from(new Set(sohEntries.map((e) => e.cmd.toUpperCase())));

    const empty: SohHistoryResult = {
      series: [],
      monthly: [],
      brand,
      brandLabel: brandText,
      sohCommands,
      totalSamples: 0,
      firstAt: null,
      lastAt: null,
      projectedEndOfLife: null,
      yearlyDegradationPct: null,
    };

    if (sohCommands.length === 0) return empty;

    // 2) Lista sessões do veículo (RLS já garante posse).
    const { data: sessions } = await supabase
      .from("obd_sessions")
      .select("id")
      .eq("user_vehicle_id", data.vehicleId);
    const sessionIds = (sessions ?? []).map((s) => s.id);
    if (sessionIds.length === 0) return empty;

    // 3) Busca samples de SoH dessas sessões.
    const { data: samples } = await supabase
      .from("obd_samples")
      .select("pid, value_num, ts")
      .in("session_id", sessionIds)
      .in("pid", sohCommands)
      .order("ts", { ascending: true });

    const raw = (samples ?? []).filter(
      (s) => typeof s.value_num === "number" && Number.isFinite(s.value_num),
    );
    if (raw.length === 0) return empty;

    const tierByCmd = new Map<string, "official" | "community">();
    sohEntries.forEach((e) => tierByCmd.set(e.cmd.toUpperCase(), entryTier(e)));

    const series: SohPoint[] = raw.map((s) => ({
      ts: typeof s.ts === "string" ? s.ts : new Date(s.ts as unknown as string).toISOString(),
      value: Number(s.value_num),
      tier: tierByCmd.get(s.pid.toUpperCase()) ?? "official",
    }));

    // 4) Agrupa por mês YYYY-MM (média).
    const byMonth = new Map<string, { sum: number; n: number }>();
    for (const p of series) {
      const m = p.ts.slice(0, 7);
      const acc = byMonth.get(m) ?? { sum: 0, n: 0 };
      acc.sum += p.value;
      acc.n += 1;
      byMonth.set(m, acc);
    }
    const monthly = Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, { sum, n }]) => ({ month, avg: +(sum / n).toFixed(2), samples: n }));

    // 5) Regressão linear simples para taxa anual de degradação + projeção EOL (70%).
    let yearlyDegradationPct: number | null = null;
    let projectedEndOfLife: string | null = null;
    if (monthly.length >= 2) {
      const xs = monthly.map((_, i) => i); // meses
      const ys = monthly.map((m) => m.avg);
      const n = xs.length;
      const sumX = xs.reduce((a, b) => a + b, 0);
      const sumY = ys.reduce((a, b) => a + b, 0);
      const sumXY = xs.reduce((acc, x, i) => acc + x * ys[i], 0);
      const sumX2 = xs.reduce((acc, x) => acc + x * x, 0);
      const denom = n * sumX2 - sumX * sumX;
      if (denom !== 0) {
        const slope = (n * sumXY - sumX * sumY) / denom; // % por mês
        const intercept = (sumY - slope * sumX) / n;
        yearlyDegradationPct = +(-slope * 12).toFixed(2); // positivo = perda %/ano
        if (slope < 0) {
          // mês em que y=70: x = (70 - intercept) / slope
          const xEol = (70 - intercept) / slope;
          if (Number.isFinite(xEol) && xEol > xs[xs.length - 1]) {
            const base = new Date(monthly[0].month + "-01T00:00:00Z");
            const eolDate = new Date(base);
            eolDate.setUTCMonth(eolDate.getUTCMonth() + Math.round(xEol));
            projectedEndOfLife = eolDate.toISOString().slice(0, 7);
          }
        }
      }
    }

    return {
      series,
      monthly,
      brand,
      brandLabel: brandText,
      sohCommands,
      totalSamples: series.length,
      firstAt: series[0].ts,
      lastAt: series[series.length - 1].ts,
      projectedEndOfLife,
      yearlyDegradationPct,
    };
  });
