// Manutenção preditiva — analisa tendências REAIS entre as últimas N sessões
// usando agregados já produzidos por compareObdSessions (média, p10, p95).
//
// Regra: zero estimativa fabricada. Cada insight cita o PID, a métrica
// estatística, a variação observada e o número de sessões consideradas.
// Sem dados suficientes (< 3 sessões com leituras) → insight não é gerado.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const DismissInput = z.object({
  vehicleId: z.number().int().positive(),
  pid: z.string().min(1),
  stat: z.string().min(1),
});

export const dismissMaintenanceInsight = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => DismissInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("obd_insight_dismissals")
      .upsert(
        { user_vehicle_id: data.vehicleId, pid: data.pid, stat: data.stat, dismissed_at: new Date().toISOString() },
        { onConflict: "user_vehicle_id,pid,stat" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const RestoreInput = z.object({
  vehicleId: z.number().int().positive(),
});
export const restoreMaintenanceInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RestoreInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("obd_insight_dismissals")
      .delete()
      .eq("user_vehicle_id", data.vehicleId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const RegisterInput = z.object({
  vehicleId: z.number().int().positive(),
  title: z.string().min(1).max(160),
  description: z.string().min(1).max(2000),
  pid: z.string().min(1),
  stat: z.string().min(1),
});
export const registerInsightAsService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RegisterInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    // Lê km atual real do veículo (sem inventar)
    const { data: veh, error: vErr } = await supabase
      .from("user_vehicles")
      .select("id, current_km, nickname, brand_text, model_text")
      .eq("id", data.vehicleId)
      .maybeSingle();
    if (vErr) throw new Error(vErr.message);
    if (!veh) throw new Error("Veículo não encontrado.");

    const { data: rec, error: insErr } = await supabase
      .from("service_records")
      .insert({
        user_vehicle_id: data.vehicleId,
        title: data.title,
        description: `[Manutenção preditiva — PID ${data.pid}/${data.stat}]\n${data.description}`,
        km_at_service: veh.current_km ?? null,
        serviced_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (insErr) throw new Error(insErr.message);

    // Marca a sugestão como tratada para não reaparecer
    await supabase
      .from("obd_insight_dismissals")
      .upsert(
        { user_vehicle_id: data.vehicleId, pid: data.pid, stat: data.stat, dismissed_at: new Date().toISOString() },
        { onConflict: "user_vehicle_id,pid,stat" },
      );

    return { ok: true, serviceRecordId: rec?.id ?? null };
  });

type Aggregate = {
  sessionId: number;
  startedAt: string;
  count: number;
  mean: number | null;
  min: number | null;
  max: number | null;
  p95: number | null;
  idleP10: number | null;
};

type TrendRule = {
  pid: string;
  /** Estatística observada por sessão. */
  stat: "mean" | "min" | "max" | "p95" | "idleP10";
  /** Sentido "ruim". */
  direction: "up" | "down";
  /** Variação absoluta mínima na regressão linear para acionar. */
  minAbsSlope: number;
  /** Variação relativa mínima entre 1ª e última sessão (fração). */
  minDeltaPct: number;
  unit: string;
  title: string;
  /** Mensagem com placeholders {delta}, {sessions}, {first}, {last}. */
  body: (ctx: { delta: string; sessions: number; first: string; last: string }) => string;
  severity: "info" | "warning" | "critical";
};

const RULES: TrendRule[] = [
  {
    pid: "0142", stat: "min", direction: "down",
    minAbsSlope: 0.05, minDeltaPct: 0.04, unit: "V",
    title: "Tensão de bateria caindo",
    severity: "warning",
    body: ({ delta, sessions, first, last }) =>
      `A tensão mínima de bateria caiu ${delta} V ao longo de ${sessions} sessões (${first} V → ${last} V). Possível desgaste de bateria 12 V ou problema no carregamento (alternador / DC-DC).`,
  },
  {
    pid: "0105", stat: "max", direction: "up",
    minAbsSlope: 0.8, minDeltaPct: 0.05, unit: "°C",
    title: "Temperatura de motor subindo",
    severity: "warning",
    body: ({ delta, sessions, first, last }) =>
      `A temperatura máxima do líquido de arrefecimento subiu ${delta} °C em ${sessions} sessões (${first} → ${last}). Verifique nível de fluido, eletroventilador, sensor ECT e válvula termostática.`,
  },
  {
    pid: "015C", stat: "max", direction: "up",
    minAbsSlope: 0.8, minDeltaPct: 0.05, unit: "°C",
    title: "Temperatura de óleo subindo",
    severity: "warning",
    body: ({ delta, sessions, first, last }) =>
      `A temperatura máxima de óleo aumentou ${delta} °C em ${sessions} sessões (${first} → ${last}). Avalie viscosidade/nível do óleo e fluxo de arrefecimento.`,
  },
  {
    pid: "010C", stat: "idleP10", direction: "up",
    minAbsSlope: 30, minDeltaPct: 0.08, unit: "rpm",
    title: "Marcha lenta elevando",
    severity: "info",
    body: ({ delta, sessions, first, last }) =>
      `O RPM de marcha lenta (p10) subiu ${delta} rpm em ${sessions} sessões (${first} → ${last}). Pode indicar sujeira no corpo de borboleta, vazamento de vácuo ou IAC desregulado.`,
  },
  {
    pid: "015E", stat: "mean", direction: "up",
    minAbsSlope: 0.2, minDeltaPct: 0.08, unit: "L/h",
    title: "Consumo médio subindo",
    severity: "info",
    body: ({ delta, sessions, first, last }) =>
      `O consumo instantâneo médio (PID 015E) subiu ${delta} L/h em ${sessions} sessões (${first} → ${last}). Verifique filtro de ar, velas, pressão de pneus e sensor MAF.`,
  },
];

function fmt(v: number, digits = 2): string {
  return v.toFixed(digits);
}

function linearSlope(values: Array<{ x: number; y: number }>): number | null {
  if (values.length < 2) return null;
  const n = values.length;
  const sx = values.reduce((a, b) => a + b.x, 0);
  const sy = values.reduce((a, b) => a + b.y, 0);
  const sxx = values.reduce((a, b) => a + b.x * b.x, 0);
  const sxy = values.reduce((a, b) => a + b.x * b.y, 0);
  const denom = n * sxx - sx * sx;
  if (denom === 0) return null;
  return (n * sxy - sx * sy) / denom;
}

export type MaintenanceInsight = {
  pid: string;
  stat: string;
  unit: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  sessionsAnalysed: number;
  first: number;
  last: number;
  slopePerSession: number;
  deltaPct: number;
};

const Input = z.object({
  vehicleId: z.number().int().positive(),
  /** quantas sessões considerar. */
  limit: z.number().int().min(3).max(20).default(8),
});

export const getMaintenanceInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }): Promise<{
    sessionsConsidered: number;
    insights: MaintenanceInsight[];
    missingPids: string[];
  }> => {
    const { supabase } = context;

    const { data: sessions, error: sErr } = await supabase
      .from("obd_sessions")
      .select("id, started_at")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(data.limit);
    if (sErr) throw new Error(sErr.message);
    if (!sessions || sessions.length < 3) {
      return { sessionsConsidered: sessions?.length ?? 0, insights: [], missingPids: [] };
    }


    // Carrega dispensas (insights ignorados ou já convertidos em manutenção)
    const { data: dismissals } = await supabase
      .from("obd_insight_dismissals")
      .select("pid, stat")
      .eq("user_vehicle_id", data.vehicleId);
    const dismissedSet = new Set((dismissals ?? []).map((d) => `${(d.pid as string).toUpperCase()}|${d.stat}`));

    // Pré-carrega amostras de todos os PIDs analisados em uma query única.
    const pids = Array.from(new Set(RULES.map((r) => r.pid)));
    const sessionIds = sessions.map((s) => Number(s.id));

    const { data: samples, error: smpErr } = await supabase
      .from("obd_samples")
      .select("session_id, pid, value_num")
      .in("session_id", sessionIds)
      .in("pid", pids)
      .not("value_num", "is", null)
      .limit(50000);
    if (smpErr) throw new Error(smpErr.message);

    // Agrega: session_id -> pid -> Aggregate
    const aggMap = new Map<string, Aggregate>();
    const valsMap = new Map<string, number[]>();
    for (const row of samples ?? []) {
      const k = `${row.session_id}|${(row.pid as string).toUpperCase()}`;
      const v = Number(row.value_num);
      if (!Number.isFinite(v)) continue;
      const arr = valsMap.get(k) ?? [];
      arr.push(v);
      valsMap.set(k, arr);
    }
    for (const [k, arr] of valsMap) {
      arr.sort((a, b) => a - b);
      const [sid, pid] = k.split("|");
      const sum = arr.reduce((a, b) => a + b, 0);
      const mean = sum / arr.length;
      const p = (frac: number) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor((arr.length - 1) * frac)))];
      aggMap.set(k, {
        sessionId: Number(sid),
        startedAt: "",
        count: arr.length,
        mean,
        min: arr[0],
        max: arr[arr.length - 1],
        p95: p(0.95),
        idleP10: p(0.1),
      });
    }

    // Ordem cronológica (mais antiga → mais recente) para tendência crescente em x.
    const orderedSessions = [...sessions].reverse();

    const insights: MaintenanceInsight[] = [];
    const missing = new Set<string>(pids);

    for (const rule of RULES) {
      if (dismissedSet.has(`${rule.pid.toUpperCase()}|${rule.stat}`)) continue;
      const series: Array<{ x: number; y: number }> = [];
      orderedSessions.forEach((s, idx) => {
        const agg = aggMap.get(`${s.id}|${rule.pid}`);
        if (!agg) return;
        const y = agg[rule.stat];
        if (y === null || !Number.isFinite(y)) return;
        series.push({ x: idx, y: y as number });
        missing.delete(rule.pid);
      });
      if (series.length < 3) continue;

      const slope = linearSlope(series);
      if (slope === null) continue;
      const first = series[0].y;
      const last = series[series.length - 1].y;
      const deltaPct = first !== 0 ? (last - first) / Math.abs(first) : 0;

      const slopeOk = rule.direction === "up" ? slope > 0 : slope < 0;
      const magnitudeOk = Math.abs(slope) >= rule.minAbsSlope;
      const deltaOk = rule.direction === "up"
        ? deltaPct >= rule.minDeltaPct
        : deltaPct <= -rule.minDeltaPct;

      if (!slopeOk || !magnitudeOk || !deltaOk) continue;

      const deltaStr = `${last - first > 0 ? "+" : ""}${fmt(last - first, 2)}`;
      insights.push({
        pid: rule.pid,
        stat: rule.stat,
        unit: rule.unit,
        title: rule.title,
        severity: rule.severity,
        sessionsAnalysed: series.length,
        first,
        last,
        slopePerSession: slope,
        deltaPct,
        body: rule.body({
          delta: deltaStr,
          sessions: series.length,
          first: fmt(first, 2),
          last: fmt(last, 2),
        }),
      });
    }

    return {
      sessionsConsidered: sessions.length,
      insights,
      missingPids: Array.from(missing),
    };
  });
