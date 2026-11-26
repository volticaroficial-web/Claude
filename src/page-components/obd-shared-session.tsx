// Visualização pública (read-only) de uma sessão OBD compartilhada por link.
// Dados 100% reais lidos de obd_sessions + obd_samples via getObdSharedSession.
// Sem login, sem ações de gravação — apenas inspeção.
import { useEffect, useState } from "react";
import { useParams } from "@tanstack/react-router";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Loader2, Share2, AlertTriangle } from "lucide-react";
import { getObdSharedSession, type SharedObdSessionPayload } from "@/lib/obd/share.functions";

const PID_LABELS: Record<string, { label: string; color: string; unit: string }> = {
  "010C": { label: "RPM",            color: "#22c55e", unit: "rpm" },
  "010D": { label: "Velocidade",     color: "#22d3ee", unit: "km/h" },
  "0105": { label: "Temp. motor",    color: "#f59e0b", unit: "°C" },
  "0142": { label: "Tensão bateria", color: "#a78bfa", unit: "V" },
  "0104": { label: "Carga motor",    color: "#10b981", unit: "%" },
  "0111": { label: "Acelerador",     color: "#f97316", unit: "%" },
  "010F": { label: "Temp. admissão", color: "#fb7185", unit: "°C" },
  "012F": { label: "Combustível",    color: "#facc15", unit: "%" },
  "015B": { label: "SoC bateria",    color: "#06b6d4", unit: "%" },
};

function fmt(ts: string | null) {
  if (!ts) return "—";
  try { return new Date(ts).toLocaleString("pt-BR"); } catch { return ts; }
}

export default function ObdSharedSessionPage() {
  const { token } = useParams({ from: "/obd/compartilhado/$token" });
  const [data, setData] = useState<SharedObdSessionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getObdSharedSession({ data: { token } })
      .then((res) => { if (alive) { setData(res); setLoading(false); } })
      .catch((e) => { if (alive) { setErr(String(e?.message ?? e)); setLoading(false); } });
    return () => { alive = false; };
  }, [token]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 text-zinc-700">
      <Loader2 className="w-5 h-5 animate-spin mr-2" /> Carregando sessão…
    </div>
  );

  if (err || !data || !data.found || !data.session) return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-6">
      <div className="max-w-md rounded-3xl bg-white border border-zinc-200 p-6 text-center shadow-sm">
        <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-3" />
        <h1 className="text-lg font-black text-zinc-900 mb-1">
          {data?.reason === "expired" ? "Link expirado" : "Sessão indisponível"}
        </h1>
        <p className="text-sm text-zinc-600">
          {data?.reason === "expired"
            ? "Este compartilhamento já passou da validade. Peça ao proprietário do veículo um novo link."
            : "O link é inválido ou foi revogado pelo proprietário."}
        </p>
      </div>
    </div>
  );

  const s = data.session;
  const series = data.series ?? {};
  const durationMin = s.endedAt
    ? Math.max(1, Math.round((new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 60000))
    : null;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="bg-white border-b border-zinc-200 px-5 py-4">
        <div className="max-w-4xl mx-auto flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] font-black text-zinc-500 flex items-center gap-1.5">
              <Share2 className="w-3 h-3" /> Sessão OBD compartilhada · VoltiCar
            </p>
            <h1 className="text-xl font-black mt-1">Diagnóstico #{s.id}</h1>
            <p className="text-sm text-zinc-600 mt-0.5">
              {fmt(s.startedAt)} {durationMin ? `· ${durationMin} min` : "· em andamento"}
            </p>
          </div>
          <div className="text-right text-[11px] text-zinc-500">
            {s.protocol && <div>Protocolo: <span className="font-mono">{s.protocol}</span></div>}
            {s.vin && <div>VIN: <span className="font-mono">{s.vin}</span></div>}
            <div>{data.totalSamples ?? 0} amostras reais</div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 py-6 space-y-4">
        {s.dtcs.length > 0 && (
          <section className="rounded-2xl bg-white border border-amber-200 p-4">
            <p className="text-[10px] uppercase tracking-[0.18em] font-black text-amber-700 mb-2">
              Códigos de falha (DTCs) ativos no encerramento
            </p>
            <div className="flex flex-wrap gap-2">
              {s.dtcs.map((d) => (
                <span key={d} className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-mono font-bold">
                  {d}
                </span>
              ))}
            </div>
          </section>
        )}

        {Object.keys(series).length === 0 ? (
          <section className="rounded-2xl bg-white border border-zinc-200 p-6 text-sm text-zinc-600">
            Nenhuma série temporal disponível para esta sessão. Os DTCs e metadados acima já refletem o registro completo.
          </section>
        ) : (
          Object.entries(series).map(([pid, points]) => {
            const meta = PID_LABELS[pid] ?? { label: pid, color: "#3b82f6", unit: "" };
            const chartData = points.map((p) => ({ t: p.ts, v: p.value }));
            const min = Math.min(...points.map((p) => p.value));
            const max = Math.max(...points.map((p) => p.value));
            const avg = points.reduce((a, p) => a + p.value, 0) / points.length;
            return (
              <section key={pid} className="rounded-2xl bg-white border border-zinc-200 p-4">
                <div className="flex items-baseline justify-between mb-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.18em] font-black text-zinc-500">{pid}</p>
                    <p className="font-black text-zinc-900">{meta.label}</p>
                  </div>
                  <div className="text-right text-xs text-zinc-600">
                    <div>min {min.toFixed(1)} · méd {avg.toFixed(1)} · máx {max.toFixed(1)} {meta.unit}</div>
                    <div className="text-[10px] text-zinc-400">{points.length} pontos</div>
                  </div>
                </div>
                <div style={{ width: "100%", height: 180 }}>
                  <ResponsiveContainer>
                    <LineChart data={chartData} margin={{ top: 5, right: 8, bottom: 0, left: -8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
                      <XAxis dataKey="t" tickFormatter={(t) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} fontSize={10} stroke="#a1a1aa" />
                      <YAxis fontSize={10} stroke="#a1a1aa" width={36} />
                      <Tooltip
                        labelFormatter={(t) => new Date(Number(t)).toLocaleString("pt-BR")}
                        formatter={(v: number) => [`${Number(v).toFixed(2)} ${meta.unit}`, meta.label]}
                      />
                      <Line type="monotone" dataKey="v" stroke={meta.color} strokeWidth={2} dot={false} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>
            );
          })
        )}

        <p className="text-center text-[11px] text-zinc-400 pt-4">
          Visualização somente leitura · dados reais coletados via ELM327 / SAE J1979
        </p>
      </main>
    </div>
  );
}
