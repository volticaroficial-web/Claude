// Alertas por desvio da baseline histórica.
//
// Compara a sessão atual com as médias das últimas N sessões do veículo
// para um conjunto de PIDs-chave. Usa z-score para classificar severidade.
// Tudo calculado no servidor a partir de obd_samples — sem mock, sem
// limiares fixos arbitrários: o limiar é estatístico (1.5σ / 2.5σ).
import { useEffect, useMemo, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, AlertOctagon, CheckCircle2, HelpCircle, Bell } from "lucide-react";
import {
  evaluateObdBaseline,
  persistObdBaselineAlerts,
  type ObdBaselineAlert,
} from "@/lib/obd-telemetry.functions";
import { PID_CATALOG } from "@/lib/obd/pid-catalog";
import { useObdSupportedPids } from "@/hooks/use-obd-supported-pids";


type Props = { vehicleId: number | null };

// PIDs candidatos: os que tipicamente revelam degradação ao longo do tempo.
// A lista final exibida é SEMPRE a interseção destes candidatos com os PIDs
// que a ECU reportou como suportados (via 0100/0120/0140) — nunca uma lista
// fixa arbitrária. Sem discovery/leitura real → nada aparece.
const CANDIDATE_PIDS = [
  "010C", // RPM
  "010D", // Velocidade
  "0105", // Temp líquido arrefecimento
  "010F", // Temp ar admissão
  "0110", // MAF
  "0111", // Throttle
  "012F", // Nível combustível
  "0142", // Tensão módulo
  "015C", // Óleo
  "045B", // SOC bateria (EV/HEV)
];

function statusMeta(s: ObdBaselineAlert["status"]) {
  switch (s) {
    case "critical":
      return { Icon: AlertOctagon, color: "text-red-400", bg: "border-red-900/60 bg-red-950/30", label: "Crítico" };
    case "warning":
      return { Icon: AlertTriangle, color: "text-amber-400", bg: "border-amber-900/60 bg-amber-950/30", label: "Atenção" };
    case "ok":
      return { Icon: CheckCircle2, color: "text-emerald-400", bg: "border-emerald-900/40 bg-emerald-950/20", label: "Normal" };
    case "insufficient":
      return { Icon: HelpCircle, color: "text-zinc-500", bg: "border-zinc-800 bg-zinc-900/40", label: "Sem baseline" };
    case "no-data":
      return { Icon: HelpCircle, color: "text-zinc-500", bg: "border-zinc-800 bg-zinc-900/40", label: "Sem leitura" };
  }
}

function fmt(n: number | null, digits = 1, unit = "") {
  if (n === null || !Number.isFinite(n)) return "—";
  return `${n.toFixed(digits)}${unit ? " " + unit : ""}`;
}

export function BaselineAlertsCard({ vehicleId }: Props) {
  const evalFn = useServerFn(evaluateObdBaseline);
  const { supported, discovered, status } = useObdSupportedPids();

  // Somente PIDs realmente suportados pela ECU atual. Sem fallback fixo:
  // se o discovery ainda não rodou, não avaliamos nada (evita alertar com
  // baseline de PIDs que o veículo nem responde).
  const pids = useMemo(
    () => CANDIDATE_PIDS.filter((p) => supported.has(p)),
    [supported],
  );

  const q = useQuery({
    queryKey: ["obd-baseline", vehicleId, pids.join(",")],
    queryFn: () => evalFn({ data: { vehicleId: vehicleId!, pids, baselineSize: 5 } }),
    enabled: !!vehicleId && pids.length > 0,
    staleTime: 20000,
    refetchInterval: 60000,
  });

  // Persistência de alertas críticos/atenção como user_notifications
  // (push nativo é disparado pelo trigger dispatch_user_notification_push).
  // Dedup local por sessão+pid+status para não chamar o servidor à toa
  // a cada refetch (60s); o servidor também faz dedupe definitivo no INSERT.
  const persistFn = useServerFn(persistObdBaselineAlerts);
  const persistedKeys = useRef<Set<string>>(new Set());
  useEffect(() => {
    const sid = q.data?.currentSessionId;
    if (!vehicleId || !sid || !q.data) return;
    const toPersist = q.data.alerts
      .filter((a) => a.status === "critical" || a.status === "warning")
      .filter((a) => !persistedKeys.current.has(`${sid}:${a.pid}:${a.status}`));
    if (toPersist.length === 0) return;
    const payload = toPersist.map((a) => ({
      pid: a.pid,
      status: a.status as "critical" | "warning",
      label: PID_CATALOG[a.pid]?.label ?? a.pid,
      current: a.current,
      baselineMean: a.baselineMean,
      baselineStd: a.baselineStd,
      zScore: a.zScore,
      deltaPct: a.deltaPct,
      unit: PID_CATALOG[a.pid]?.unit ?? "",
    }));
    toPersist.forEach((a) => persistedKeys.current.add(`${sid}:${a.pid}:${a.status}`));
    persistFn({ data: { vehicleId, sessionId: sid, alerts: payload } }).catch(() => {
      // Em caso de erro, libera para tentar de novo no próximo refetch.
      toPersist.forEach((a) => persistedKeys.current.delete(`${sid}:${a.pid}:${a.status}`));
    });
  }, [q.data, vehicleId, persistFn]);

  if (!vehicleId) return null;


  // Mostrar apenas PIDs efetivamente lidos pela OBD2 na sessão atual.
  // Sem leitura real (a.current === null) → não exibimos, pois o alerta
  // não tem base de comparação confiável.
  const alerts = (q.data?.alerts ?? []).filter((a) => a.current !== null && Number.isFinite(a.current));
  const sorted = [...alerts].sort((a, b) => {
    const order = { critical: 0, warning: 1, ok: 2, insufficient: 3, "no-data": 4 } as const;
    return order[a.status] - order[b.status];
  });
  const counts = alerts.reduce(
    (acc, a) => { acc[a.status]++; return acc; },
    { critical: 0, warning: 0, ok: 0, insufficient: 0, "no-data": 0 },
  );

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Bell className="h-4 w-4 text-[#0A84FF]" />
        <h3 className="text-sm font-semibold text-zinc-100">Alertas vs baseline</h3>
        <span className="ml-auto text-[10px] uppercase tracking-wider text-zinc-500">
          {counts.critical} crít · {counts.warning} atn · {counts.ok} ok
        </span>
      </div>

      {status !== "connected" ? (
        <p className="text-xs text-zinc-500">
          Conecte o ELM327 para que o app descubra quais PIDs seu veículo
          suporta e comece a monitorar desvios em relação à baseline real.
        </p>
      ) : !discovered ? (
        <p className="text-xs text-zinc-500">
          Descobrindo PIDs suportados pela ECU…
        </p>
      ) : pids.length === 0 ? (
        <p className="text-xs text-zinc-500">
          Nenhum dos PIDs monitorados por baseline é suportado por esta ECU.
          Nada a exibir — sem dados reais não geramos alertas.
        </p>
      ) : q.isLoading ? (
        <p className="text-xs text-zinc-500">Avaliando desvios…</p>
      ) : alerts.length === 0 ? (
        <p className="text-xs text-zinc-500">
          Aguardando primeiras leituras reais dos PIDs suportados
          ({pids.length}). Assim que o ELM327 entregar valores, eles aparecem
          aqui comparados com a baseline histórica.
        </p>
      ) : (
        <ul className="space-y-2">
          {sorted.map((a) => {
            const meta = statusMeta(a.status);
            const pidMeta = PID_CATALOG[a.pid];
            const unit = pidMeta?.unit ?? "";
            return (
              <li key={a.pid} className={`flex items-start gap-2 rounded-md border px-3 py-2 ${meta.bg}`}>
                <meta.Icon className={`mt-0.5 h-4 w-4 shrink-0 ${meta.color}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-100 truncate">
                      {pidMeta?.label ?? a.pid}
                    </span>
                    <span className={`text-[10px] font-semibold uppercase tracking-wider ${meta.color}`}>
                      {meta.label}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Atual: <span className="text-zinc-200">{fmt(a.current, 1, unit)}</span>
                    {" · "}Baseline: <span className="text-zinc-200">{fmt(a.baselineMean, 1, unit)}</span>
                    {a.baselineStd !== null && a.baselineStd > 0 && (
                      <> ± {fmt(a.baselineStd, 1, unit)}</>
                    )}
                  </div>
                  <div className="text-[10px] text-zinc-500">
                    z = {fmt(a.zScore, 2)} · Δ {a.deltaPct === null ? "—" : `${a.deltaPct.toFixed(1)}%`}
                    {" · "}{a.sessionsConsidered} sessões base
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-[10px] text-zinc-500">
        Severidade estatística (z-score sobre média/desvio das últimas 5 sessões reais).
      </p>
    </div>
  );
}
