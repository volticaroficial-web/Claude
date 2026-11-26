// Comparação entre sessões OBD.
//
// Calcula, no servidor, agregados reais (média, p95, idle p10, min/max) do
// PID escolhido para as últimas N sessões do veículo. Plota a média por
// sessão e mostra a tendência (regressão linear simples) como indicador
// de degradação. Todos os dados vêm de obd_samples — sem mock.
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";
import { GitCompare, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { compareObdSessions, type ObdCompareResult } from "@/lib/obd-telemetry.functions";
import { PID_CATALOG, listPids } from "@/lib/obd/pid-catalog";
import { useObdSupportedPids } from "@/hooks/use-obd-supported-pids";

type Props = { vehicleId: number | null };

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}
function fmt(n: number | null, digits = 1, unit = "") {
  if (n === null || !Number.isFinite(n)) return "—";
  return `${n.toFixed(digits)}${unit ? " " + unit : ""}`;
}

export function SessionComparisonCard({ vehicleId }: Props) {
  const compareFn = useServerFn(compareObdSessions);
  const { supported } = useObdSupportedPids();
  const [pid, setPid] = useState<string>("010C"); // RPM

  const pidOptions = useMemo(() => {
    const all = listPids().filter((p) => p.unit !== "" && p.unit !== "—");
    if (supported.size === 0) return all;
    return all.filter((p) => supported.has(p.pid.toUpperCase()));
  }, [supported]);

  const q = useQuery<ObdCompareResult>({
    queryKey: ["obd-compare", vehicleId, pid],
    queryFn: () => compareFn({ data: { vehicleId: vehicleId!, pid, limit: 8 } }),
    enabled: !!vehicleId,
    staleTime: 15000,
    refetchInterval: 30000,
  });

  const meta = PID_CATALOG[pid.toUpperCase()];
  const unit = meta?.unit ?? "";
  const data = q.data;

  const chartData = useMemo(() => {
    if (!data) return [];
    return data.sessions.map((s) => ({
      label: fmtDate(s.startedAt),
      mean: s.mean,
      p95: s.p95,
      idleP10: s.idleP10,
      count: s.count,
    }));
  }, [data]);

  if (!vehicleId) return null;

  const trend = data?.trend;
  const dir = trend?.direction ?? "insufficient";
  const TrendIcon = dir === "up" ? TrendingUp : dir === "down" ? TrendingDown : Minus;
  const trendColor =
    dir === "insufficient" ? "text-zinc-500"
    : dir === "flat" ? "text-zinc-400"
    : dir === "up" ? "text-emerald-400"
    : "text-amber-400";

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <GitCompare className="h-4 w-4 text-[#0A84FF]" />
        <h3 className="text-sm font-semibold text-zinc-100">Comparação entre sessões</h3>
        <span className="ml-auto text-[10px] uppercase tracking-wider text-zinc-500">
          últimas {data?.sessions.length ?? 0}
        </span>
      </div>

      <label className="block text-[11px] text-zinc-400">
        Parâmetro (PID)
        <select
          value={pid}
          onChange={(e) => setPid(e.target.value)}
          className="mt-1 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
        >
          {pidOptions.map((p) => (
            <option key={p.pid} value={p.pid}>{p.label} ({p.unit})</option>
          ))}
        </select>
      </label>

      {q.isLoading ? (
        <p className="text-xs text-zinc-500">Calculando agregados…</p>
      ) : !data || data.sessions.length === 0 ? (
        <p className="text-xs text-zinc-500">
          Sem sessões gravadas ainda para este veículo. Conecte o dongle OBD2 — cada
          conexão vira uma sessão comparável.
        </p>
      ) : (
        <>
          <div className="h-52 rounded-md border border-zinc-800 bg-zinc-900/50 p-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fill: "#71717a", fontSize: 10 }} />
                <YAxis tick={{ fill: "#71717a", fontSize: 10 }} domain={["auto", "auto"]} unit={unit ? ` ${unit}` : ""} />
                <Tooltip
                  contentStyle={{ background: "#09090b", border: "1px solid #27272a", fontSize: 11 }}
                  labelStyle={{ color: "#a1a1aa" }}
                  formatter={(v: number, name: string) => [`${v?.toFixed?.(2) ?? v} ${unit}`.trim(), name]}
                />
                <Legend wrapperStyle={{ fontSize: 10, color: "#a1a1aa" }} />
                <Bar dataKey="mean" name="Média" fill="#0A84FF" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Line type="monotone" dataKey="p95" name="P95" stroke="#f59e0b" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="idleP10" name="P10 (idle)" stroke="#22d3ee" strokeWidth={1.5} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2">
            <TrendIcon className={`h-4 w-4 ${trendColor}`} />
            <div className="text-[11px] text-zinc-300">
              <div className="font-medium">
                Tendência:{" "}
                {dir === "insufficient" ? "amostras insuficientes" :
                 dir === "flat" ? "estável" :
                 dir === "up" ? "subindo" : "caindo"}
              </div>
              <div className="text-zinc-500">
                Inclinação: {fmt(trend?.slopePerSession ?? null, 3, `${unit}/sessão`)} ·
                {" "}Δ total: {trend?.deltaPct === null ? " —" : ` ${trend!.deltaPct.toFixed(1)}%`}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="text-zinc-500">
                <tr className="border-b border-zinc-800">
                  <th className="py-1 pr-2 text-left font-medium">Sessão</th>
                  <th className="py-1 pr-2 text-right font-medium">Amostras</th>
                  <th className="py-1 pr-2 text-right font-medium">Média</th>
                  <th className="py-1 pr-2 text-right font-medium">P10</th>
                  <th className="py-1 pr-2 text-right font-medium">P95</th>
                  <th className="py-1 pr-2 text-right font-medium">Mín</th>
                  <th className="py-1 text-right font-medium">Máx</th>
                </tr>
              </thead>
              <tbody className="text-zinc-300">
                {data.sessions.map((s) => (
                  <tr key={s.sessionId} className="border-b border-zinc-900/60">
                    <td className="py-1 pr-2">{fmtDate(s.startedAt)}</td>
                    <td className="py-1 pr-2 text-right">{s.count}</td>
                    <td className="py-1 pr-2 text-right">{fmt(s.mean, 1, unit)}</td>
                    <td className="py-1 pr-2 text-right">{fmt(s.idleP10, 1, unit)}</td>
                    <td className="py-1 pr-2 text-right">{fmt(s.p95, 1, unit)}</td>
                    <td className="py-1 pr-2 text-right">{fmt(s.min, 1, unit)}</td>
                    <td className="py-1 text-right">{fmt(s.max, 1, unit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[10px] text-zinc-500">
            Fonte: obd_samples · agregados calculados no servidor · fórmula {meta?.formula ?? "—"}.
          </p>
        </>
      )}
    </div>
  );
}
