import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Activity, AlertTriangle, RefreshCw, ChevronDown, ChevronUp, ShieldCheck } from "lucide-react";
import { getVehicleHealthScore, type HealthScoreResult } from "@/lib/obd/health-score.functions";

function colorFor(score: number): string {
  if (score >= 90) return "#22c55e";
  if (score >= 75) return "#84cc16";
  if (score >= 60) return "#eab308";
  if (score >= 40) return "#f97316";
  return "#ef4444";
}

function severityColor(sev: "ok" | "info" | "warning" | "critical"): string {
  if (sev === "critical") return "#ef4444";
  if (sev === "warning") return "#f97316";
  if (sev === "info") return "#0A84FF";
  return "#22c55e";
}

export function HealthScoreCard({ vehicleId }: { vehicleId: number | null }) {
  const fetchScore = useServerFn(getVehicleHealthScore);
  const [data, setData] = useState<HealthScoreResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!vehicleId) return;
    setLoading(true);
    setErr(null);
    try {
      const r = await fetchScore({ data: { vehicleId } });
      setData(r);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Falha ao calcular score.");
    } finally {
      setLoading(false);
    }
  }, [vehicleId, fetchScore]);

  useEffect(() => { void load(); }, [load]);

  if (!vehicleId) return null;

  const score = data?.score ?? null;
  const grade = data?.grade ?? null;
  const color = score !== null ? colorFor(score) : "#64748b";

  return (
    <div
      className="rounded-3xl p-4"
      style={{
        background: "var(--obd-surface)",
        border: "1px solid var(--obd-border)",
        boxShadow: score !== null ? `0 24px 60px -40px ${color}aa` : undefined,
      }}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" style={{ color }} />
          <span className="text-[11px] uppercase tracking-[0.16em] font-black" style={{ color: "var(--obd-fg-muted)" }}>
            Saúde do veículo
          </span>
        </div>
        <button
          onClick={() => void load()}
          disabled={loading}
          className="p-1.5 rounded-lg transition-opacity disabled:opacity-50"
          style={{ background: "rgba(255,255,255,.04)", border: "1px solid var(--obd-border)" }}
          aria-label="Recalcular"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} style={{ color: "var(--obd-fg-muted)" }} />
        </button>
      </div>

      {err && (
        <div className="flex items-start gap-2 p-3 rounded-xl text-[12px]" style={{ background: "rgba(239,68,68,.08)", border: "1px solid rgba(239,68,68,.3)", color: "#fca5a5" }}>
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      {!err && data && score === null && (
        <div className="text-[12px] leading-relaxed" style={{ color: "var(--obd-fg-muted)" }}>
          {data.reason ?? "Sem dados suficientes."}
        </div>
      )}

      {!err && data && score !== null && (
        <>
          <div className="flex items-end gap-4 mb-3">
            <div className="relative">
              <svg width="96" height="96" viewBox="0 0 96 96">
                <circle cx="48" cy="48" r="42" fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="8" />
                <circle
                  cx="48" cy="48" r="42" fill="none"
                  stroke={color} strokeWidth="8" strokeLinecap="round"
                  strokeDasharray={`${(score / 100) * 264} 264`}
                  transform="rotate(-90 48 48)"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black tabular-nums" style={{ color: "var(--obd-fg)" }}>{score}</span>
                <span className="text-[10px] font-bold" style={{ color }}>{grade}</span>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] uppercase tracking-[0.14em] font-black mb-1" style={{ color: "var(--obd-fg-muted)" }}>
                Base: {data.sessionsConsidered} sessão{data.sessionsConsidered === 1 ? "" : "ões"}
              </p>
              <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>
                Última leitura: {data.lastSessionAt ? new Date(data.lastSessionAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—"}
              </p>
              <p className="text-[10px] mt-1" style={{ color: "var(--obd-fg-muted)" }}>
                Atualizado {new Date(data.computedAt).toLocaleTimeString("pt-BR")}
              </p>
            </div>
          </div>

          <button
            onClick={() => setOpen((v) => !v)}
            className="w-full flex items-center justify-between p-2.5 rounded-xl text-[11px] font-bold uppercase tracking-[0.12em]"
            style={{ background: "rgba(255,255,255,.03)", border: "1px solid var(--obd-border)", color: "var(--obd-fg-muted)" }}
          >
            <span className="flex items-center gap-1.5"><Activity className="w-3.5 h-3.5" /> Como chegamos nesse valor</span>
            {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {open && (
            <div className="mt-2 space-y-2">
              {data.breakdown.map((b) => {
                const c = severityColor(b.severity);
                const pct = Math.min(100, (Math.abs(b.delta) / b.weight) * 100);
                return (
                  <div key={b.key} className="rounded-xl p-3" style={{ background: "rgba(255,255,255,.025)", border: "1px solid var(--obd-border)" }}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[12px] font-black" style={{ color: "var(--obd-fg)" }}>{b.label}</span>
                      <span className="text-[12px] font-black tabular-nums" style={{ color: b.delta < 0 ? c : "#22c55e" }}>
                        {b.delta < 0 ? b.delta : "0"} pts
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden mb-1.5" style={{ background: "rgba(255,255,255,.05)" }}>
                      <div className="h-full" style={{ width: `${pct}%`, background: c, transition: "width .4s" }} />
                    </div>
                    <p className="text-[11px] leading-relaxed" style={{ color: "var(--obd-fg-muted)" }}>{b.detail}</p>
                  </div>
                );
              })}
              <p className="text-[10px] mt-1" style={{ color: "var(--obd-fg-muted)" }}>
                Score derivado apenas de dados reais: DTCs ativos, alertas disparados, tendências preditivas e cobertura de PIDs essenciais. Nenhum valor estimado.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
