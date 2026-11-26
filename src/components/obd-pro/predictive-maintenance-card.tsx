// Card "Manutenção preditiva" — baseada em tendências reais entre sessões.
// Sem placeholder: vazio quando não há dados suficientes (< 3 sessões / PIDs ausentes).
import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, Info, Loader2, Wrench, CheckCircle2, X, RotateCcw } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  getMaintenanceInsights,
  type MaintenanceInsight,
  dismissMaintenanceInsight,
  registerInsightAsService,
  restoreMaintenanceInsights,
} from "@/lib/obd/maintenance-insights.functions";

export function PredictiveMaintenanceCard({ vehicleId }: { vehicleId: number | null }) {
  const fetcher = useServerFn(getMaintenanceInsights);
  const dismissFn = useServerFn(dismissMaintenanceInsight);
  const registerFn = useServerFn(registerInsightAsService);
  const restoreFn = useServerFn(restoreMaintenanceInsights);

  const [state, setState] = useState<{
    loading: boolean;
    sessionsConsidered: number;
    insights: MaintenanceInsight[];
    missingPids: string[];
    error?: string;
  }>({ loading: true, sessionsConsidered: 0, insights: [], missingPids: [] });

  const [busy, setBusy] = useState<string | null>(null);

  const reload = useCallback(() => {
    if (!vehicleId) { setState({ loading: false, sessionsConsidered: 0, insights: [], missingPids: [] }); return; }
    setState((s) => ({ ...s, loading: true, error: undefined }));
    fetcher({ data: { vehicleId, limit: 8 } })
      .then((res) => setState({ loading: false, ...res }))
      .catch((err: unknown) => {
        setState({
          loading: false, sessionsConsidered: 0, insights: [], missingPids: [],
          error: err instanceof Error ? err.message : "Falha ao analisar tendências.",
        });
      });
  }, [vehicleId, fetcher]);

  useEffect(() => { reload(); }, [reload]);

  async function onRegister(ins: MaintenanceInsight) {
    if (!vehicleId) return;
    const key = `reg-${ins.pid}-${ins.stat}`;
    setBusy(key);
    try {
      await registerFn({
        data: {
          vehicleId,
          pid: ins.pid,
          stat: ins.stat,
          title: ins.title,
          description: ins.body,
        },
      });
      toast.success("Manutenção registrada no histórico do veículo.");
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao registrar manutenção.");
    } finally {
      setBusy(null);
    }
  }

  async function onDismiss(ins: MaintenanceInsight) {
    if (!vehicleId) return;
    const key = `dis-${ins.pid}-${ins.stat}`;
    setBusy(key);
    try {
      await dismissFn({ data: { vehicleId, pid: ins.pid, stat: ins.stat } });
      toast.message("Sugestão ignorada.");
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao ignorar sugestão.");
    } finally {
      setBusy(null);
    }
  }

  async function onRestore() {
    if (!vehicleId) return;
    setBusy("restore");
    try {
      await restoreFn({ data: { vehicleId } });
      toast.message("Sugestões restauradas.");
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao restaurar.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4 text-cyan-400" />
          <p className="text-[12px] font-black text-cyan-200">Manutenção preditiva</p>
        </div>
        <div className="flex items-center gap-2">
          <p className="text-[9px] uppercase tracking-[0.14em] text-zinc-500 font-black">
            {state.sessionsConsidered > 0 ? `${state.sessionsConsidered} sessões` : "—"}
          </p>
          {vehicleId && !state.loading && (
            <button
              onClick={onRestore}
              disabled={busy === "restore"}
              className="text-zinc-500 hover:text-cyan-300 disabled:opacity-40"
              title="Restaurar sugestões ignoradas"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {state.loading ? (
        <div className="py-6 text-center">
          <Loader2 className="w-4 h-4 animate-spin mx-auto text-cyan-400" />
        </div>
      ) : state.error ? (
        <p className="text-[11px] text-red-300">{state.error}</p>
      ) : state.sessionsConsidered < 3 ? (
        <div className="flex items-start gap-2 text-[11px] text-zinc-400">
          <Info className="w-3.5 h-3.5 text-cyan-400 mt-0.5 shrink-0" />
          <p>São necessárias pelo menos 3 sessões finalizadas com leituras reais para detectar tendências. Continue rodando o OBD2 nas próximas viagens.</p>
        </div>
      ) : state.insights.length === 0 ? (
        <div className="flex items-start gap-2 text-[11px] text-emerald-200">
          <Activity className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
          <p>
            Nenhuma tendência preocupante detectada nas últimas {state.sessionsConsidered} sessões.
            {state.missingPids.length > 0 && (
              <span className="block text-zinc-500 mt-1">
                PIDs sem amostras suficientes: {state.missingPids.join(", ")}.
              </span>
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {state.insights.map((ins, i) => (
            <InsightRow
              key={i}
              insight={ins}
              busy={busy}
              onRegister={() => onRegister(ins)}
              onDismiss={() => onDismiss(ins)}
            />
          ))}
          {state.missingPids.length > 0 && (
            <p className="text-[10px] text-zinc-500 leading-snug pt-1">
              <span className="font-black">Sem leituras suficientes:</span> {state.missingPids.join(", ")}.
              Tendências para esses PIDs não foram avaliadas.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function InsightRow({
  insight, busy, onRegister, onDismiss,
}: {
  insight: MaintenanceInsight;
  busy: string | null;
  onRegister: () => void;
  onDismiss: () => void;
}) {
  const color =
    insight.severity === "critical" ? "border-red-500/40 bg-red-500/10 text-red-200"
    : insight.severity === "warning" ? "border-amber-500/40 bg-amber-500/10 text-amber-100"
    : "border-cyan-500/30 bg-cyan-500/5 text-cyan-100";
  const Icon = insight.severity === "critical" ? AlertTriangle : insight.severity === "warning" ? AlertTriangle : Info;
  const regKey = `reg-${insight.pid}-${insight.stat}`;
  const disKey = `dis-${insight.pid}-${insight.stat}`;
  return (
    <div className={`rounded-xl border p-2.5 ${color}`}>
      <div className="flex items-start gap-2">
        <Icon className="w-4 h-4 mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-black leading-tight">{insight.title}</p>
          <p className="text-[11px] leading-snug mt-0.5 opacity-90">{insight.body}</p>
          <p className="text-[9px] uppercase tracking-[0.12em] text-zinc-500 font-black mt-1">
            PID {insight.pid} · {insight.stat} · {insight.sessionsAnalysed} sessões · Δ {(insight.deltaPct * 100).toFixed(1)}%
          </p>
          <div className="flex items-center gap-2 mt-2">
            <button
              onClick={onRegister}
              disabled={busy !== null}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-[10px] font-black uppercase tracking-wider hover:bg-emerald-500/30 disabled:opacity-50"
            >
              {busy === regKey
                ? <Loader2 className="w-3 h-3 animate-spin" />
                : <CheckCircle2 className="w-3 h-3" />}
              Registrar manutenção
            </button>
            <button
              onClick={onDismiss}
              disabled={busy !== null}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-700/40 border border-zinc-600/40 text-zinc-300 text-[10px] font-black uppercase tracking-wider hover:bg-zinc-700/60 disabled:opacity-50"
            >
              {busy === disKey
                ? <Loader2 className="w-3 h-3 animate-spin" />
                : <X className="w-3 h-3" />}
              Ignorar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
