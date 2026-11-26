// Histórico de telemetria persistida: lista as últimas sessões OBD do veículo
// e plota a série real de um PID escolhido (vinda de obd_samples).
//
// Tudo o que aparece aqui foi gravado durante uma conexão ELM327 real — se
// não existe sessão ou amostra, mostra estado vazio explícito. Sem mock.
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { History, Activity } from "lucide-react";
import {
  listObdSessions,
  getObdSessionSeries,
  type ObdSessionRow,
} from "@/lib/obd-telemetry.functions";
import { PID_CATALOG, listPids } from "@/lib/obd/pid-catalog";
import { useObdSupportedPids } from "@/hooks/use-obd-supported-pids";

type Props = { vehicleId: number | null };

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function fmtDuration(start: string, end: string | null) {
  if (!end) return "em curso";
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const min = Math.floor(ms / 60000);
  if (min < 1) return `${Math.round(ms / 1000)} s`;
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)}h ${min % 60}min`;
}

export function TelemetryHistoryCard({ vehicleId }: Props) {
  const listFn = useServerFn(listObdSessions);
  const seriesFn = useServerFn(getObdSessionSeries);
  const { supported } = useObdSupportedPids();

  const sessionsQuery = useQuery({
    queryKey: ["obd-sessions", vehicleId],
    queryFn: () => listFn({ data: { vehicleId: vehicleId!, limit: 10 } }),
    enabled: !!vehicleId,
    refetchInterval: 15000,
    staleTime: 10000,
  });

  const sessions: ObdSessionRow[] = sessionsQuery.data ?? [];
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);
  const [selectedPid, setSelectedPid] = useState<string>("010C"); // RPM por padrão

  useEffect(() => {
    if (sessions.length === 0) { setSelectedSessionId(null); return; }
    if (!selectedSessionId || !sessions.some((s) => s.id === selectedSessionId)) {
      setSelectedSessionId(sessions[0].id);
    }
  }, [sessions, selectedSessionId]);

  // PIDs disponíveis para gráfico = interseção entre catálogo numérico e o
  // que a ECU suporta (quando há discovery). Sem discovery, mostra catálogo.
  const pidOptions = useMemo(() => {
    const all = listPids().filter((p) => p.unit !== "" && p.unit !== "—");
    if (supported.size === 0) return all;
    return all.filter((p) => supported.has(p.pid.toUpperCase()));
  }, [supported]);

  const seriesQuery = useQuery({
    queryKey: ["obd-session-series", selectedSessionId, selectedPid],
    queryFn: () => seriesFn({ data: { sessionId: selectedSessionId!, pid: selectedPid, limit: 2000 } }),
    enabled: !!selectedSessionId && !!selectedPid,
    staleTime: 8000,
    refetchInterval: 10000,
  });

  const chartData = useMemo(() => {
    const pts = seriesQuery.data ?? [];
    return pts.map((p) => ({
      t: p.ts,
      v: p.value,
      label: new Date(p.ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    }));
  }, [seriesQuery.data]);

  const pidMeta = PID_CATALOG[selectedPid.toUpperCase()];

  if (!vehicleId) return null;

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <History className="h-4 w-4 text-[#0A84FF]" />
        <h3 className="text-sm font-semibold text-zinc-100">Histórico de telemetria</h3>
        <span className="ml-auto text-[10px] uppercase tracking-wider text-zinc-500">
          {sessions.length} sessão(ões)
        </span>
      </div>

      {sessionsQuery.isLoading ? (
        <p className="text-xs text-zinc-500">Carregando sessões…</p>
      ) : sessions.length === 0 ? (
        <p className="text-xs text-zinc-500">
          Nenhuma sessão gravada ainda. Conecte o dongle OBD2 — cada conexão é
          registrada automaticamente e as leituras numéricas viram série
          histórica.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="block text-[11px] text-zinc-400">
              Sessão
              <select
                value={selectedSessionId ?? ""}
                onChange={(e) => setSelectedSessionId(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {fmtDateTime(s.started_at)} · {fmtDuration(s.started_at, s.ended_at)} · {s.sample_count} amostras
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[11px] text-zinc-400">
              Parâmetro (PID)
              <select
                value={selectedPid}
                onChange={(e) => setSelectedPid(e.target.value)}
                className="mt-1 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
              >
                {pidOptions.map((p) => (
                  <option key={p.pid} value={p.pid}>
                    {p.label} ({p.unit})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="h-48 rounded-md border border-zinc-800 bg-zinc-900/50 p-2">
            {seriesQuery.isLoading ? (
              <p className="text-xs text-zinc-500">Carregando série…</p>
            ) : chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-center text-xs text-zinc-500">
                <div>
                  <Activity className="mx-auto mb-1 h-4 w-4 opacity-50" />
                  Sem amostras gravadas para este PID nesta sessão.
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fill: "#71717a", fontSize: 10 }} minTickGap={32} />
                  <YAxis
                    tick={{ fill: "#71717a", fontSize: 10 }}
                    domain={["auto", "auto"]}
                    unit={pidMeta?.unit ? ` ${pidMeta.unit}` : ""}
                  />
                  <Tooltip
                    contentStyle={{ background: "#09090b", border: "1px solid #27272a", fontSize: 11 }}
                    labelStyle={{ color: "#a1a1aa" }}
                    formatter={(v: number) => [`${v.toFixed(2)} ${pidMeta?.unit ?? ""}`.trim(), pidMeta?.label ?? selectedPid]}
                  />
                  <Line type="monotone" dataKey="v" stroke="#0A84FF" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {chartData.length > 0 && (
            <p className="text-[10px] text-zinc-500">
              {chartData.length} pontos · fonte: obd_samples · fórmula SAE J1979 ({pidMeta?.formula ?? "—"}).
            </p>
          )}
        </>
      )}
    </div>
  );
}
