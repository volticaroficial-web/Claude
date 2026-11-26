// Score de saúde consolidado do veículo (0–100), 100% derivado de dados reais.
// Regras (mem://constraints/obd-seriousness):
//  - Sem sessões → score = null e razão explícita "sem dados".
//  - Cada penalidade lista PID/origem, magnitude e janela.
//  - Nada de valor fabricado, nada de placeholder.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  vehicleId: z.number().int().positive(),
});

export type HealthBreakdownItem = {
  key: string;
  label: string;
  delta: number; // negativo = penalidade, 0 = ok
  weight: number; // máximo absoluto que essa categoria pode descontar
  detail: string;
  severity: "ok" | "info" | "warning" | "critical";
};

export type HealthScoreResult = {
  score: number | null;
  grade: "A" | "B" | "C" | "D" | "F" | null;
  computedAt: string;
  sessionsConsidered: number;
  lastSessionAt: string | null;
  reason: string | null; // preenchido quando score = null
  breakdown: HealthBreakdownItem[];
};

const ESSENTIAL_PIDS = ["010C", "010D", "0105", "0142", "0104", "010B"];

function gradeFor(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 60) return "C";
  if (score >= 40) return "D";
  return "F";
}

export const getVehicleHealthScore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }): Promise<HealthScoreResult> => {
    const { supabase } = context;
    const now = new Date();
    const since30 = new Date(now.getTime() - 30 * 24 * 3600_000).toISOString();

    // 1. Últimas 8 sessões para contexto + última sessão (DTCs / PIDs cobertos)
    const { data: sessions, error: sErr } = await supabase
      .from("obd_sessions")
      .select("id, started_at, dtcs")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(8);
    if (sErr) throw new Error(sErr.message);

    if (!sessions || sessions.length === 0) {
      return {
        score: null,
        grade: null,
        computedAt: now.toISOString(),
        sessionsConsidered: 0,
        lastSessionAt: null,
        reason: "Sem sessões OBD registradas para este veículo. Conecte o adaptador e grave ao menos uma leitura.",
        breakdown: [],
      };
    }

    const lastSession = sessions[0];
    const lastSessionAt = lastSession.started_at as string;
    const breakdown: HealthBreakdownItem[] = [];

    // 2. DTCs ativos na última sessão (peso máx -40)
    const dtcCodes: string[] = Array.isArray(lastSession.dtcs) ? (lastSession.dtcs as string[]) : [];
    let dtcPenalty = 0;
    if (dtcCodes.length > 0) {
      const { data: catalog } = await supabase
        .from("obd_dtc_catalog")
        .select("code, severity")
        .in("code", dtcCodes);
      const sevMap = new Map((catalog ?? []).map((c) => [String(c.code).toUpperCase(), String(c.severity ?? "info").toLowerCase()]));
      let crit = 0, warn = 0, info = 0;
      for (const code of dtcCodes) {
        const sev = sevMap.get(code.toUpperCase()) ?? "warning";
        if (sev === "critical" || sev === "high") crit++;
        else if (sev === "warning" || sev === "medium") warn++;
        else info++;
      }
      dtcPenalty = Math.min(40, crit * 15 + warn * 8 + info * 3);
      breakdown.push({
        key: "dtcs",
        label: "DTCs ativos",
        delta: -dtcPenalty,
        weight: 40,
        severity: crit > 0 ? "critical" : warn > 0 ? "warning" : "info",
        detail: `${dtcCodes.length} código(s) presentes na última leitura (${crit} crítico, ${warn} alerta, ${info} info).`,
      });
    } else {
      breakdown.push({
        key: "dtcs",
        label: "DTCs ativos",
        delta: 0,
        weight: 40,
        severity: "ok",
        detail: "Nenhum DTC ativo na última sessão.",
      });
    }

    // 3. Alertas disparados nos últimos 30 dias (peso máx -20)
    const { data: alertEvents } = await supabase
      .from("obd_alert_events")
      .select("id, metric, created_at")
      .eq("vehicle_id", data.vehicleId)
      .gte("created_at", since30)
      .order("created_at", { ascending: false })
      .limit(200);
    const evs = alertEvents ?? [];
    let alertPenalty = 0;
    if (evs.length > 0) {
      const uniqMetrics = new Set(evs.map((e) => String(e.metric)));
      // 2 pts por disparo, +3 extra por métrica distinta envolvida.
      alertPenalty = Math.min(20, evs.length * 2 + uniqMetrics.size * 3);
      breakdown.push({
        key: "alerts",
        label: "Alertas (30 dias)",
        delta: -Math.round(alertPenalty),
        weight: 20,
        severity: evs.length >= 10 ? "critical" : evs.length >= 3 ? "warning" : "info",
        detail: `${evs.length} disparo(s) em ${uniqMetrics.size} métrica(s): ${Array.from(uniqMetrics).slice(0, 4).join(", ")}${uniqMetrics.size > 4 ? "…" : ""}.`,
      });
    } else {
      breakdown.push({
        key: "alerts",
        label: "Alertas (30 dias)",
        delta: 0,
        weight: 20,
        severity: "ok",
        detail: "Nenhum alerta disparado nos últimos 30 dias.",
      });
    }

    // 4. Insights preditivos ativos (peso máx -25)
    try {
      const mod = await import("@/lib/obd/maintenance-insights.functions");
      const r = await mod.getMaintenanceInsights({ data: { vehicleId: data.vehicleId, limit: 8 } });
      const list = r.insights ?? [];
      if (list.length > 0) {
        let crit = 0, warn = 0, info = 0;
        for (const i of list) {
          if (i.severity === "critical") crit++;
          else if (i.severity === "warning") warn++;
          else info++;
        }
        const pen = Math.min(25, crit * 12 + warn * 6 + info * 2);
        breakdown.push({
          key: "predictive",
          label: "Manutenção preditiva",
          delta: -Math.round(pen),
          weight: 25,
          severity: crit > 0 ? "critical" : warn > 0 ? "warning" : "info",
          detail: `${list.length} tendência(s) detectada(s) nas últimas ${r.sessionsConsidered} sessões (${crit} crítico, ${warn} alerta, ${info} info).`,
        });
      } else {
        breakdown.push({
          key: "predictive",
          label: "Manutenção preditiva",
          delta: 0,
          weight: 25,
          severity: "ok",
          detail: r.sessionsConsidered < 3
            ? `Apenas ${r.sessionsConsidered} sessão(ões) — necessárias 3+ para detectar tendência.`
            : "Nenhuma tendência negativa identificada.",
        });
      }
    } catch {
      breakdown.push({
        key: "predictive",
        label: "Manutenção preditiva",
        delta: 0,
        weight: 25,
        severity: "info",
        detail: "Análise indisponível no momento.",
      });
    }

    // 5. Cobertura de PIDs essenciais na última sessão (peso máx -15)
    const { data: lastSamples } = await supabase
      .from("obd_samples")
      .select("pid")
      .eq("session_id", lastSession.id)
      .in("pid", ESSENTIAL_PIDS)
      .limit(5000);
    const present = new Set((lastSamples ?? []).map((s) => String(s.pid).toUpperCase()));
    const missing = ESSENTIAL_PIDS.filter((p) => !present.has(p));
    if (missing.length > 0) {
      const pen = Math.min(15, missing.length * 3);
      breakdown.push({
        key: "coverage",
        label: "Cobertura de PIDs essenciais",
        delta: -pen,
        weight: 15,
        severity: missing.length >= 4 ? "warning" : "info",
        detail: `${missing.length} de ${ESSENTIAL_PIDS.length} PIDs essenciais sem leitura na última sessão (${missing.join(", ")}).`,
      });
    } else {
      breakdown.push({
        key: "coverage",
        label: "Cobertura de PIDs essenciais",
        delta: 0,
        weight: 15,
        severity: "ok",
        detail: "Todos os PIDs essenciais foram lidos na última sessão.",
      });
    }

    const totalPenalty = breakdown.reduce((a, b) => a + Math.abs(Math.min(0, b.delta)), 0);
    const score = Math.max(0, Math.min(100, Math.round(100 - totalPenalty)));

    return {
      score,
      grade: gradeFor(score),
      computedAt: now.toISOString(),
      sessionsConsidered: sessions.length,
      lastSessionAt,
      reason: null,
      breakdown,
    };
  });
