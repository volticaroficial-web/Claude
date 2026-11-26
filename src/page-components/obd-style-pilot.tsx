// Página piloto de validação visual — replica fielmente o estilo do SessionDetailModal.
// NÃO lê telemetria real. Os números abaixo são EXEMPLO ESTÁTICO marcado como tal.
// Objetivo: validar paleta, tipografia e densidade antes de aplicar nas telas reais do OBD.
import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, FileDown, GitCompare, Share2, AlertTriangle } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Button } from "@/components/ui/button";

const PID_SERIES: Array<{ pid: string; label: string; unit: string; color: string; gen: (t: number) => number }> = [
  { pid: "010C", label: "RPM",         unit: "rpm",  color: "#22c55e", gen: (t) => 800 + Math.sin(t / 6) * 400 + Math.sin(t / 2.1) * 250 + 600 },
  { pid: "010D", label: "Velocidade",  unit: "km/h", color: "#22d3ee", gen: (t) => Math.max(0, 40 + Math.sin(t / 8) * 30 + Math.sin(t / 3) * 8) },
  { pid: "0105", label: "Temp. motor", unit: "°C",   color: "#f59e0b", gen: (t) => 78 + Math.sin(t / 18) * 6 + t * 0.04 },
  { pid: "0111", label: "Acelerador",  unit: "%",    color: "#f97316", gen: (t) => Math.max(0, 25 + Math.sin(t / 4) * 30 + Math.sin(t / 1.4) * 15) },
  { pid: "0142", label: "Tensão bat.", unit: "V",    color: "#a78bfa", gen: (t) => 13.9 + Math.sin(t / 12) * 0.25 },
];

export default function ObdStylePilot() {
  const series = useMemo(
    () =>
      PID_SERIES.map((s) => ({
        ...s,
        points: Array.from({ length: 90 }, (_, i) => ({ t: i, v: Number(s.gen(i).toFixed(2)) })),
      })),
    []
  );

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      {/* Banner explícito — não é tela real */}
      <div className="sticky top-0 z-10 bg-amber-500/15 border-b border-amber-500/40 px-4 py-2 flex items-center gap-2 backdrop-blur">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
        <p className="text-[11px] text-amber-100">
          <span className="font-black">PROTÓTIPO VISUAL</span> · valores ilustrativos · nenhuma leitura real do veículo
        </p>
        <Link to="/" className="ml-auto text-[11px] text-amber-200 underline">sair</Link>
      </div>

      <div className="mx-auto max-w-3xl p-4 space-y-4">
        {/* Cartão principal — mesmo esqueleto do SessionDetailModal */}
        <div
          className="bg-zinc-950 rounded-3xl border border-emerald-500/30"
          style={{ boxShadow: "0 0 40px -10px rgba(34,197,94,.5)" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 p-4 border-b border-emerald-500/20">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.22em] font-black text-emerald-400">Sessão OBD2</p>
              <h3 className="text-lg font-black truncate">#0000 · Exemplo visual</h3>
            </div>
            <Link
              to="/"
              className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/5 hover:bg-white/10"
              aria-label="Voltar"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
          </div>

          <div className="p-4 space-y-4">
            {/* Resumo */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <Info label="VIN" value="9BWZZZ377VT004251" />
              <Info label="Protocolo" value="ISO 15765-4 CAN" />
              <Info label="DTCs nesta sessão" value="Nenhum" accent="#22c55e" />
              <Info label="Amostras" value="1.842" />
            </div>

            {/* Comparar */}
            <div className="rounded-2xl p-3 border border-cyan-500/30 bg-cyan-500/5">
              <div className="flex items-center gap-2 mb-2">
                <GitCompare className="w-4 h-4 text-cyan-400" />
                <p className="text-[12px] font-black text-cyan-200">Comparar com outra sessão</p>
              </div>
              <select
                disabled
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-[12px] text-zinc-400"
              >
                <option>— escolher sessão —</option>
              </select>
            </div>

            {/* Gráficos */}
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] font-black text-emerald-400 mb-2">
                Evolução durante a sessão
              </p>
              <div className="space-y-3">
                {series.map((s) => (
                  <div key={s.pid} className="rounded-2xl p-3 bg-white/5 border border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[12px] font-black" style={{ color: s.color }}>
                        {s.label} <span className="text-[10px] text-zinc-500">({s.unit})</span>
                      </p>
                      <span className="text-[10px] text-zinc-500">{s.points.length} pts</span>
                    </div>
                    <div className="h-36">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={s.points}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                          <XAxis
                            dataKey="t"
                            tick={{ fontSize: 9, fill: "#a1a1aa" }}
                            label={{ value: "s", position: "insideBottomRight", offset: -2, fill: "#71717a", fontSize: 9 }}
                          />
                          <YAxis tick={{ fontSize: 9, fill: "#a1a1aa" }} />
                          <Tooltip
                            contentStyle={{
                              background: "#09090b",
                              border: `1px solid ${s.color}55`,
                              borderRadius: 8,
                              fontSize: 11,
                            }}
                          />
                          <Line type="monotone" dataKey="v" stroke={s.color} strokeWidth={1.8} dot={false} isAnimationActive={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Compartilhar */}
            <div className="rounded-2xl p-3 border border-emerald-500/30 bg-emerald-500/5">
              <div className="flex items-center gap-2 mb-2">
                <Share2 className="w-4 h-4 text-emerald-300" />
                <p className="text-[12px] font-black text-emerald-200">Compartilhar com a oficina (somente leitura)</p>
              </div>
              <Button size="sm" disabled className="bg-emerald-500 text-zinc-950 font-black opacity-60">
                <Share2 className="w-4 h-4 mr-1" /> Gerar link para oficina
              </Button>
              <p className="text-[10px] text-zinc-400 mt-2">
                Quem tiver o link verá apenas esta sessão. Você pode revogar a qualquer momento.
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="p-3 border-t border-emerald-500/20 flex flex-wrap gap-2">
            <Button size="sm" disabled className="bg-emerald-500 text-zinc-950 font-black opacity-60">
              <FileDown className="w-4 h-4 mr-1" /> Baixar PDF
            </Button>
            <Button size="sm" variant="outline" disabled className="border-emerald-500/40 text-emerald-300 opacity-60">
              <FileDown className="w-4 h-4 mr-1" /> CSV bruto
            </Button>
            <Button size="sm" variant="outline" disabled className="border-cyan-500/50 text-cyan-300 opacity-60">
              <FileDown className="w-4 h-4 mr-1" /> PDF comparação
            </Button>
          </div>
        </div>

        <p className="text-center text-[11px] text-zinc-500">
          Aprove este estilo para eu replicar em Painel, Mostradores, Alertas e Laboratório.
        </p>
      </div>
    </div>
  );
}

function Info({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl p-2 bg-white/5 border border-white/10">
      <p className="text-[9px] uppercase tracking-[0.14em] text-zinc-500 font-black">{label}</p>
      <p className="font-black truncate" style={{ color: accent ?? "#fafafa" }}>{value}</p>
    </div>
  );
}
