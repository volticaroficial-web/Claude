// Server functions para persistência da telemetria OBD bruta.
//
// Modelo:
//  - obd_sessions: 1 registro por conexão real ao dongle (start..end).
//  - obd_samples : N leituras (pid, ts, value_num) coletadas durante a sessão.
//
// Todas as escritas vão pelo cliente autenticado do usuário; a RLS já valida
// que o user_vehicle_id pertence ao chamador. Não usar service role aqui:
// telemetria é dado do usuário, não privilegiado.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { z } from "zod";

// ─── Início de sessão ──────────────────────────────────────────────
const StartInput = z.object({
  vehicleId: z.number().int().positive(),
  vin: z.string().trim().max(32).nullable().optional(),
  protocol: z.string().trim().max(64).nullable().optional(),
});

export const startObdSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => StartInput.parse(d))
  .handler(async ({ data, context }): Promise<{ sessionId: number }> => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("obd_sessions")
      .insert({
        user_vehicle_id: data.vehicleId,
        vin: data.vin ?? null,
        protocol: data.protocol ?? null,
        dtcs: [],
        summary: {},
      })
      .select("id")
      .single();
    if (error || !row) throw new Error(error?.message ?? "Falha ao iniciar sessão OBD.");
    return { sessionId: Number(row.id) };
  });

// ─── Append de amostras (batch) ────────────────────────────────────
// Limite alto para acomodar lotes de 5–10 s com ~30 PIDs polled.
const AppendInput = z.object({
  sessionId: z.number().int().positive(),
  samples: z
    .array(
      z.object({
        pid: z.string().min(2).max(16),
        ts: z.number().int().positive(), // ms epoch
        valueNum: z.number().finite().nullable().optional(),
        valueText: z.string().max(64).nullable().optional(),
      }),
    )
    .min(1)
    .max(1000),
});

export const appendObdSamples = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => AppendInput.parse(d))
  .handler(async ({ data, context }): Promise<{ inserted: number }> => {
    const { supabase } = context;
    const rows = data.samples.map((s) => ({
      session_id: data.sessionId,
      ts: new Date(s.ts).toISOString(),
      pid: s.pid.toUpperCase(),
      value_num: s.valueNum ?? null,
      value_text: s.valueText ?? null,
    }));
    const { error, count } = await supabase
      .from("obd_samples")
      .insert(rows, { count: "exact" });
    if (error) throw new Error(error.message);
    return { inserted: count ?? rows.length };
  });

// ─── Encerramento de sessão ────────────────────────────────────────
const EndInput = z.object({
  sessionId: z.number().int().positive(),
  dtcs: z.array(z.string()).optional(),
  summary: z.record(z.string(), z.unknown()).optional(),
});

export const endObdSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => EndInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const patch: {
      ended_at: string;
      dtcs?: Json;
      summary?: Json;
    } = { ended_at: new Date().toISOString() };
    if (data.dtcs) patch.dtcs = data.dtcs as Json;
    if (data.summary) patch.summary = data.summary as Json;
    const { error } = await supabase
      .from("obd_sessions")
      .update(patch)
      .eq("id", data.sessionId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// ─── Listagem de sessões ───────────────────────────────────────────
const ListInput = z.object({
  vehicleId: z.number().int().positive(),
  limit: z.number().int().min(1).max(50).default(10),
});

export type ObdSessionRow = {
  id: number;
  started_at: string;
  ended_at: string | null;
  vin: string | null;
  protocol: string | null;
  dtcs: string[];
  sample_count: number;
};

export const listObdSessions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListInput.parse(d))
  .handler(async ({ data, context }): Promise<ObdSessionRow[]> => {
    const { supabase } = context;
    const { data: sessions, error } = await supabase
      .from("obd_sessions")
      .select("id, started_at, ended_at, vin, protocol, dtcs")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    if (!sessions || sessions.length === 0) return [];

    // Conta amostras em paralelo (head:true => sem payload, só count).
    const counts = await Promise.all(
      sessions.map((s) =>
        supabase
          .from("obd_samples")
          .select("id", { head: true, count: "exact" })
          .eq("session_id", s.id)
          .then((r) => r.count ?? 0),
      ),
    );

    return sessions.map((s, i) => ({
      id: Number(s.id),
      started_at: String(s.started_at),
      ended_at: s.ended_at ? String(s.ended_at) : null,
      vin: s.vin ?? null,
      protocol: s.protocol ?? null,
      dtcs: Array.isArray(s.dtcs) ? (s.dtcs as string[]) : [],
      sample_count: counts[i] ?? 0,
    }));
  });

// ─── Série temporal por PID ────────────────────────────────────────
const SeriesInput = z.object({
  sessionId: z.number().int().positive(),
  pid: z.string().min(2).max(16),
  limit: z.number().int().min(10).max(5000).default(2000),
});

export type ObdSamplePoint = { ts: number; value: number };

export const getObdSessionSeries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SeriesInput.parse(d))
  .handler(async ({ data, context }): Promise<ObdSamplePoint[]> => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("obd_samples")
      .select("ts, value_num")
      .eq("session_id", data.sessionId)
      .eq("pid", data.pid.toUpperCase())
      .not("value_num", "is", null)
      .order("ts", { ascending: true })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return (rows ?? [])
      .map((r) => ({
        ts: new Date(String(r.ts)).getTime(),
        value: Number(r.value_num),
      }))
      .filter((p) => Number.isFinite(p.value) && Number.isFinite(p.ts));
  });

// ─── Comparação entre sessões (agregados por PID) ───────────────────
// Para cada uma das últimas N sessões do veículo, calcula estatísticas reais
// (count, mean, min, max, p95, idleP10) do PID escolhido a partir de
// obd_samples. Também devolve uma tendência (regressão linear simples) da
// média ao longo das sessões — usada como indicador de degradação.
const CompareInput = z.object({
  vehicleId: z.number().int().positive(),
  pid: z.string().min(2).max(16),
  limit: z.number().int().min(2).max(20).default(8),
});

export type ObdSessionAggregate = {
  sessionId: number;
  startedAt: string;
  endedAt: string | null;
  count: number;
  mean: number | null;
  min: number | null;
  max: number | null;
  p95: number | null;
  idleP10: number | null; // p10 — útil p/ idle de RPM, repouso de bateria
};

export type ObdCompareResult = {
  pid: string;
  sessions: ObdSessionAggregate[]; // ordem cronológica (mais antiga → mais nova)
  trend: {
    slopePerSession: number | null; // unidades por sessão
    deltaPct: number | null;        // variação % da 1ª para a última média
    direction: "up" | "down" | "flat" | "insufficient";
  };
};

function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export const compareObdSessions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CompareInput.parse(d))
  .handler(async ({ data, context }): Promise<ObdCompareResult> => {
    const { supabase } = context;
    const pid = data.pid.toUpperCase();

    const { data: sessions, error: sErr } = await supabase
      .from("obd_sessions")
      .select("id, started_at, ended_at")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(data.limit);
    if (sErr) throw new Error(sErr.message);
    if (!sessions || sessions.length === 0) {
      return { pid, sessions: [], trend: { slopePerSession: null, deltaPct: null, direction: "insufficient" } };
    }

    const aggregates: ObdSessionAggregate[] = await Promise.all(
      sessions.map(async (s) => {
        const { data: rows, error } = await supabase
          .from("obd_samples")
          .select("value_num")
          .eq("session_id", s.id)
          .eq("pid", pid)
          .not("value_num", "is", null)
          .limit(5000);
        if (error) throw new Error(error.message);
        const values = (rows ?? [])
          .map((r) => Number(r.value_num))
          .filter((v) => Number.isFinite(v));
        if (values.length === 0) {
          return {
            sessionId: Number(s.id),
            startedAt: String(s.started_at),
            endedAt: s.ended_at ? String(s.ended_at) : null,
            count: 0, mean: null, min: null, max: null, p95: null, idleP10: null,
          };
        }
        const sorted = [...values].sort((a, b) => a - b);
        const sum = values.reduce((acc, v) => acc + v, 0);
        return {
          sessionId: Number(s.id),
          startedAt: String(s.started_at),
          endedAt: s.ended_at ? String(s.ended_at) : null,
          count: values.length,
          mean: sum / values.length,
          min: sorted[0],
          max: sorted[sorted.length - 1],
          p95: percentile(sorted, 0.95),
          idleP10: percentile(sorted, 0.10),
        };
      }),
    );

    // Cronológico crescente p/ tendência
    const chrono = [...aggregates].reverse();
    const meansIdx = chrono
      .map((a, i) => ({ i, m: a.mean }))
      .filter((x): x is { i: number; m: number } => x.m !== null);

    let slope: number | null = null;
    let deltaPct: number | null = null;
    let direction: ObdCompareResult["trend"]["direction"] = "insufficient";

    if (meansIdx.length >= 2) {
      // Regressão linear y = a + b*x (x = índice da sessão)
      const n = meansIdx.length;
      const sumX = meansIdx.reduce((s, p) => s + p.i, 0);
      const sumY = meansIdx.reduce((s, p) => s + p.m, 0);
      const sumXY = meansIdx.reduce((s, p) => s + p.i * p.m, 0);
      const sumXX = meansIdx.reduce((s, p) => s + p.i * p.i, 0);
      const denom = n * sumXX - sumX * sumX;
      slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
      const first = meansIdx[0].m;
      const last = meansIdx[meansIdx.length - 1].m;
      deltaPct = first !== 0 ? ((last - first) / Math.abs(first)) * 100 : null;
      const refMean = sumY / n;
      const threshold = Math.abs(refMean) * 0.005; // 0,5% da média como zona "flat"
      direction = Math.abs(slope) <= threshold ? "flat" : slope > 0 ? "up" : "down";
    }

    return { pid, sessions: chrono, trend: { slopePerSession: slope, deltaPct, direction } };
  });

// ─── Alertas por desvio da baseline histórica ───────────────────────
// Para cada PID informado, compara a sessão mais recente do veículo contra
// uma baseline calculada com as N sessões anteriores (média + desvio padrão
// da média de cada sessão). Severidade derivada do z-score:
//   |z| < 1.5  → ok
//   1.5..2.5  → warning
//   ≥ 2.5     → critical
// Requer ≥ 3 sessões com dados para o PID; abaixo disso devolve
// status "insufficient" e não emite alerta.
const BaselineInput = z.object({
  vehicleId: z.number().int().positive(),
  pids: z.array(z.string().min(2).max(16)).min(1).max(12),
  baselineSize: z.number().int().min(2).max(20).default(5),
});

export type ObdBaselineAlert = {
  pid: string;
  status: "ok" | "warning" | "critical" | "insufficient" | "no-data";
  current: number | null;        // média da sessão atual
  baselineMean: number | null;   // média das médias das N sessões anteriores
  baselineStd: number | null;    // desvio padrão das médias anteriores
  zScore: number | null;
  deltaPct: number | null;       // (current - baselineMean) / |baselineMean|
  sessionsConsidered: number;
};

export type ObdBaselineResult = {
  currentSessionId: number | null;
  currentSessionStartedAt: string | null;
  alerts: ObdBaselineAlert[];
};

function meanOf(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function stdOf(values: number[], mean: number): number {
  if (values.length < 2) return 0;
  const v = values.reduce((acc, x) => acc + (x - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(v);
}

export const evaluateObdBaseline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => BaselineInput.parse(d))
  .handler(async ({ data, context }): Promise<ObdBaselineResult> => {
    const { supabase } = context;
    const total = data.baselineSize + 1; // atual + baseline

    const { data: sessions, error: sErr } = await supabase
      .from("obd_sessions")
      .select("id, started_at")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(total);
    if (sErr) throw new Error(sErr.message);
    if (!sessions || sessions.length === 0) {
      return { currentSessionId: null, currentSessionStartedAt: null, alerts: [] };
    }

    const current = sessions[0];
    const baseline = sessions.slice(1);

    // Para cada PID, calcula a média de cada sessão (atual + baselines).
    const alerts: ObdBaselineAlert[] = await Promise.all(
      data.pids.map(async (rawPid) => {
        const pid = rawPid.toUpperCase();

        const fetchSessionMean = async (sid: number): Promise<number | null> => {
          const { data: rows, error } = await supabase
            .from("obd_samples")
            .select("value_num")
            .eq("session_id", sid)
            .eq("pid", pid)
            .not("value_num", "is", null)
            .limit(5000);
          if (error) throw new Error(error.message);
          const vals = (rows ?? [])
            .map((r) => Number(r.value_num))
            .filter((v) => Number.isFinite(v));
          if (vals.length === 0) return null;
          return meanOf(vals);
        };

        const currentMean = await fetchSessionMean(Number(current.id));
        const baselineMeansRaw = await Promise.all(
          baseline.map((s) => fetchSessionMean(Number(s.id))),
        );
        const baselineMeans = baselineMeansRaw.filter((v): v is number => v !== null);

        if (currentMean === null) {
          return {
            pid, status: "no-data",
            current: null, baselineMean: null, baselineStd: null,
            zScore: null, deltaPct: null,
            sessionsConsidered: baselineMeans.length,
          };
        }
        if (baselineMeans.length < 2) {
          return {
            pid, status: "insufficient",
            current: currentMean, baselineMean: null, baselineStd: null,
            zScore: null, deltaPct: null,
            sessionsConsidered: baselineMeans.length,
          };
        }

        const bMean = meanOf(baselineMeans);
        const bStd = stdOf(baselineMeans, bMean);
        const deltaPct = bMean !== 0 ? ((currentMean - bMean) / Math.abs(bMean)) * 100 : null;
        const z = bStd > 0 ? (currentMean - bMean) / bStd : 0;
        const abs = Math.abs(z);
        const status: ObdBaselineAlert["status"] =
          abs >= 2.5 ? "critical" : abs >= 1.5 ? "warning" : "ok";

        return {
          pid, status,
          current: currentMean,
          baselineMean: bMean,
          baselineStd: bStd,
          zScore: z,
          deltaPct,
          sessionsConsidered: baselineMeans.length,
        };
      }),
    );

    return {
      currentSessionId: Number(current.id),
      currentSessionStartedAt: String(current.started_at),
      alerts,
    };
  });

// ─── Persistência de alertas críticos (passo 9) ─────────────────────
// Recebe a saída de `evaluateObdBaseline` (já calculada no servidor) e
// grava cada alerta crítico/atenção como `user_notifications`. O trigger
// existente `dispatch_user_notification_push` dispara o push nativo
// automaticamente. Dedupe por (sessionId, pid) usando o campo `link`
// como chave determinística — não há duplicação entre execuções.
//
// Observação: `obd_alert_events` exige `alert_id` referenciando
// `obd_alerts` (alertas configurados pelo usuário). Eventos de baseline
// não têm regra de usuário associada, então não usamos essa tabela aqui
// para não inventar relacionamentos falsos.
const PersistAlertsInput = z.object({
  vehicleId: z.number().int().positive(),
  sessionId: z.number().int().positive(),
  alerts: z
    .array(
      z.object({
        pid: z.string().min(2).max(16),
        status: z.enum(["critical", "warning"]),
        label: z.string().max(120),
        current: z.number().finite().nullable(),
        baselineMean: z.number().finite().nullable(),
        baselineStd: z.number().finite().nullable(),
        zScore: z.number().finite().nullable(),
        deltaPct: z.number().finite().nullable(),
        unit: z.string().max(16).optional(),
      }),
    )
    .min(1)
    .max(20),
});

export const persistObdBaselineAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => PersistAlertsInput.parse(d))
  .handler(async ({ data, context }): Promise<{ inserted: number; skipped: number }> => {
    const { supabase, userId } = context;

    // Resolve auth_user_id real e label do veículo (para corpo da notificação).
    const { data: vehicle, error: vErr } = await supabase
      .from("user_vehicles")
      .select("id, nickname, brand_text, model_text")
      .eq("id", data.vehicleId)
      .maybeSingle();
    if (vErr) throw new Error(vErr.message);
    if (!vehicle) throw new Error("Veículo não encontrado ou sem acesso.");

    const vehicleLabel =
      vehicle.nickname?.trim() ||
      [vehicle.brand_text, vehicle.model_text].filter(Boolean).join(" ").trim() ||
      "seu veículo";

    let inserted = 0;
    let skipped = 0;

    for (const a of data.alerts) {
      // Chave determinística no link → dedupe natural.
      const link = `/garagem/veiculo/${data.vehicleId}/obd?baseline=${data.sessionId}:${a.pid}:${a.status}`;

      const { data: existing, error: exErr } = await supabase
        .from("user_notifications")
        .select("id")
        .eq("user_id", userId)
        .eq("type", "obd_baseline_alert")
        .eq("link", link)
        .limit(1);
      if (exErr) throw new Error(exErr.message);
      if (existing && existing.length > 0) {
        skipped++;
        continue;
      }

      const unit = a.unit ? ` ${a.unit}` : "";
      const cur = a.current === null ? "—" : a.current.toFixed(1) + unit;
      const base = a.baselineMean === null ? "—" : a.baselineMean.toFixed(1) + unit;
      const z = a.zScore === null ? "—" : a.zScore.toFixed(2);
      const delta = a.deltaPct === null ? "" : ` (${a.deltaPct.toFixed(1)}%)`;

      const icon = a.status === "critical" ? "🚨" : "⚠️";
      const sevLabel = a.status === "critical" ? "Crítico" : "Atenção";

      const { error: insErr } = await supabase.from("user_notifications").insert({
        user_id: userId,
        type: "obd_baseline_alert",
        title: `${icon} ${sevLabel}: ${a.label}`,
        body: `${vehicleLabel} — atual ${cur} vs baseline ${base} · z=${z}${delta}`,
        link,
      });
      if (insErr) throw new Error(insErr.message);
      inserted++;
    }

    return { inserted, skipped };
  });

// ─── Diário de bordo (passo 10) ─────────────────────────────────────
// Linha do tempo unificada por veículo, combinando 3 fontes reais:
//   - obd_sessions: cada conexão ao dongle (com DTCs detectados)
//   - obd_trips: viagens registradas
//   - user_notifications: alertas de baseline já persistidos (passo 9)
// Sem dados sintéticos: se uma fonte estiver vazia, simplesmente não aparece.
const TimelineInput = z.object({
  vehicleId: z.number().int().positive(),
  limit: z.number().int().min(1).max(100).default(30),
});

export type ObdTimelineItem =
  | {
      kind: "session";
      id: string;
      timestamp: string;
      protocol: string | null;
      dtcCount: number;
      sampleCount: number;
      durationS: number | null;
    }
  | {
      kind: "trip";
      id: string;
      timestamp: string;
      distanceKm: number | null;
      avgSpeed: number | null;
      durationS: number | null;
    }
  | {
      kind: "alert";
      id: string;
      timestamp: string;
      severity: "critical" | "warning";
      title: string;
      body: string | null;
    };

export const getObdTimeline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => TimelineInput.parse(d))
  .handler(async ({ data, context }): Promise<ObdTimelineItem[]> => {
    const { supabase, userId } = context;
    const items: ObdTimelineItem[] = [];

    // 1) Sessões + contagem de amostras (RLS valida posse do veículo).
    const { data: sessions, error: sErr } = await supabase
      .from("obd_sessions")
      .select("id, started_at, ended_at, protocol, dtcs")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(data.limit);
    if (sErr) throw new Error(sErr.message);

    if (sessions && sessions.length > 0) {
      const counts = await Promise.all(
        sessions.map((s) =>
          supabase
            .from("obd_samples")
            .select("id", { head: true, count: "exact" })
            .eq("session_id", s.id)
            .then((r) => r.count ?? 0),
        ),
      );
      sessions.forEach((s, i) => {
        const dtcs = Array.isArray(s.dtcs) ? (s.dtcs as unknown[]) : [];
        const durationS =
          s.ended_at && s.started_at
            ? Math.max(
                0,
                Math.round(
                  (new Date(String(s.ended_at)).getTime() -
                    new Date(String(s.started_at)).getTime()) /
                    1000,
                ),
              )
            : null;
        items.push({
          kind: "session",
          id: String(s.id),
          timestamp: String(s.started_at),
          protocol: s.protocol ?? null,
          dtcCount: dtcs.length,
          sampleCount: counts[i] ?? 0,
          durationS,
        });
      });
    }

    // 2) Viagens.
    const { data: trips, error: tErr } = await supabase
      .from("obd_trips")
      .select("id, started_at, distance_km, avg_speed, duration_s")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(data.limit);
    if (tErr) throw new Error(tErr.message);
    (trips ?? []).forEach((t) => {
      items.push({
        kind: "trip",
        id: String(t.id),
        timestamp: String(t.started_at),
        distanceKm: t.distance_km !== null ? Number(t.distance_km) : null,
        avgSpeed: t.avg_speed !== null ? Number(t.avg_speed) : null,
        durationS: t.duration_s !== null ? Number(t.duration_s) : null,
      });
    });

    // 3) Alertas baseline (persistidos no passo 9 com link contendo o vehicleId).
    const linkPrefix = `/garagem/veiculo/${data.vehicleId}/obd?baseline=`;
    const { data: alerts, error: aErr } = await supabase
      .from("user_notifications")
      .select("id, created_at, title, body, link")
      .eq("user_id", userId)
      .eq("type", "obd_baseline_alert")
      .like("link", `${linkPrefix}%`)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (aErr) throw new Error(aErr.message);
    (alerts ?? []).forEach((a) => {
      // O link tem formato …?baseline=SID:PID:STATUS — pegamos o status final.
      const tail = String(a.link ?? "").split(":").pop() ?? "";
      const severity: "critical" | "warning" =
        tail === "critical" ? "critical" : "warning";
      items.push({
        kind: "alert",
        id: String(a.id),
        timestamp: String(a.created_at),
        severity,
        title: String(a.title),
        body: a.body ? String(a.body) : null,
      });
    });

    // Ordenação cronológica decrescente unificada.
    items.sort((x, y) => +new Date(y.timestamp) - +new Date(x.timestamp));
    return items.slice(0, data.limit);
  });

