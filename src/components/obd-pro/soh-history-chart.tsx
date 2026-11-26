// Gráfico de degradação histórica do SoH (State of Health) do pacote HV.
// Só plota dados REAIS lidos do BMS e persistidos em obd_samples.
// Sem dados, mostra estado explícito — nunca inventa série fictícia.

import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Activity, TrendingDown, Info, Loader2 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, ReferenceLine } from "recharts";
import { getSohHistory, type SohHistoryResult } from "@/lib/obd/soh-history.functions";

export function SohHistoryChart({ vehicleId, refreshKey = 0 }: { vehicleId: number; refreshKey?: number }) {
  const fetchHistory = useServerFn(getSohHistory);
  const [data, setData] = useState<SohHistoryResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fetchHistory({ data: { vehicleId } })
      .then((r) => { if (alive) setData(r); })
      .catch((e) => { if (alive) setError((e as Error).message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [vehicleId, refreshKey, fetchHistory]);

  if (loading) {
    return (
      <div className="p-4 rounded-xl flex items-center gap-2 text-xs" style={{ background: "var(--obd-surface)", color: "var(--obd-fg-muted)" }}>
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando histórico de SoH…
      </div>
    );
  }
  if (error) {
    return <div className="p-3 rounded-xl text-xs" style={{ background: "var(--obd-surface)", color: "#ef4444" }}>Erro: {error}</div>;
  }
  if (!data || data.sohCommands.length === 0) {
    return (
      <div className="p-4 rounded-xl space-y-2" style={{ background: "var(--obd-surface)" }}>
        <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--obd-fg)" }}>
          <Activity className="w-4 h-4" /> Histórico de SoH
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: "var(--obd-fg-muted)" }}>
          Esta marca ainda não tem PID público estável para SoH no catálogo.
          Quando uma fonte validada for adicionada, o histórico aparecerá aqui.
        </p>
      </div>
    );
  }
  if (data.monthly.length === 0) {
    return (
      <div className="p-4 rounded-xl space-y-2" style={{ background: "var(--obd-surface)" }}>
        <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--obd-fg)" }}>
          <Activity className="w-4 h-4" /> Histórico de SoH
        </div>
        <p className="text-[11px] leading-relaxed flex gap-1.5 items-start" style={{ color: "var(--obd-fg-muted)" }}>
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Sem leituras de SoH gravadas ainda. Conecte o ELM327, abra a aba <strong>Bateria</strong> e toque em
            <strong> Ler BMS agora</strong>. A cada leitura real, um novo ponto será adicionado neste gráfico.
          </span>
        </p>
      </div>
    );
  }

  const hasCommunity = data.series.some((p) => p.tier === "community");
  const latest = data.monthly[data.monthly.length - 1];
  const first = data.monthly[0];
  const dropPp = +(first.avg - latest.avg).toFixed(2);

  return (
    <div className="p-4 rounded-xl space-y-3" style={{ background: "var(--obd-surface)" }}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--obd-fg)" }}>
          <Activity className="w-4 h-4" /> Histórico de SoH
          {hasCommunity && (
            <span className="text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded" style={{ color: "#f59e0b", background: "rgba(245,158,11,.15)" }}>
              Inclui não oficial
            </span>
          )}
        </div>
        <span className="text-[10px] font-mono" style={{ color: "var(--obd-fg-muted)" }}>
          {data.totalSamples} leituras · {data.monthly.length} meses
        </span>
      </div>

      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.monthly} margin={{ top: 6, right: 6, left: -10, bottom: 0 }}>
            <XAxis dataKey="month" tick={{ fontSize: 10, fill: "var(--obd-fg-muted)" }} stroke="var(--obd-border)" />
            <YAxis
              domain={[60, 100]}
              tick={{ fontSize: 10, fill: "var(--obd-fg-muted)" }}
              stroke="var(--obd-border)"
              width={32}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              contentStyle={{ background: "var(--obd-bg)", border: "1px solid var(--obd-border)", borderRadius: 8, fontSize: 11 }}
              labelStyle={{ color: "var(--obd-fg)" }}
              formatter={(val: number) => [`${val.toFixed(2)}%`, "SoH médio"]}
            />
            <ReferenceLine y={70} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "Fim de vida (70%)", fill: "#ef4444", fontSize: 9, position: "insideTopRight" }} />
            <ReferenceLine y={80} stroke="#f59e0b" strokeDasharray="3 3" />
            <Line
              type="monotone"
              dataKey="avg"
              stroke="#22d3ee"
              strokeWidth={2}
              dot={{ r: 3, fill: "#22d3ee" }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-3 gap-2 text-[10px]">
        <Stat label="Atual" value={`${latest.avg.toFixed(1)}%`} color="#22d3ee" />
        <Stat
          label="Variação total"
          value={`${dropPp >= 0 ? "−" : "+"}${Math.abs(dropPp).toFixed(1)} pp`}
          color={dropPp > 0 ? "#ef4444" : "#22c55e"}
        />
        <Stat
          label="Por ano"
          value={data.yearlyDegradationPct != null ? `${data.yearlyDegradationPct >= 0 ? "−" : "+"}${Math.abs(data.yearlyDegradationPct).toFixed(1)}%` : "—"}
          color="#f59e0b"
          icon={<TrendingDown className="w-2.5 h-2.5" />}
        />
      </div>

      {data.projectedEndOfLife && (
        <div className="text-[11px] leading-relaxed p-2 rounded-md flex gap-2 items-start" style={{ background: "rgba(239,68,68,.08)", color: "#ef4444" }}>
          <TrendingDown className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Projeção linear: SoH atinge 70% em <strong>{data.projectedEndOfLife}</strong>.
            Esta é uma extrapolação simples baseada nos últimos {data.monthly.length} meses — degradação real costuma desacelerar.
          </span>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, color, icon }: { label: string; value: string; color: string; icon?: React.ReactNode }) {
  return (
    <div className="p-2 rounded-md" style={{ background: "var(--obd-bg)" }}>
      <div className="flex items-center gap-1" style={{ color: "var(--obd-fg-muted)" }}>{icon}{label}</div>
      <div className="font-mono tabular-nums text-sm font-bold" style={{ color }}>{value}</div>
    </div>
  );
}
