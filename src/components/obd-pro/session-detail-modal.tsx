// Modal de detalhe / comparação de sessão OBD2: gráficos evolutivos + export PDF.
import { useEffect, useMemo, useState } from "react";
import { X, FileDown, GitCompare, Loader2, Share2, Copy, ShieldOff } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { generateSessionPdf, generateComparisonPdf, downloadPdf, type ObdPdfSession } from "@/lib/obd-pdf";
import { buildSessionCsv, downloadCsv } from "@/lib/obd-csv";
import { TripReportCard } from "@/components/obd-pro/trip-report-card";
import { createObdSessionShare, revokeObdSessionShare } from "@/lib/obd/share.functions";

type SessionLite = {
  id: number;
  started_at: string;
  ended_at: string | null;
  vin: string | null;
  protocol: string | null;
  dtcs: unknown;
  summary: unknown;
};

type SamplePoint = { ts: string; pid: string; value_num: number | null };

const PID_LABELS: Record<string, { label: string; color: string; unit: string }> = {
  "010C": { label: "RPM",           color: "#22c55e", unit: "rpm" },
  "010D": { label: "Velocidade",    color: "#22d3ee", unit: "km/h" },
  "0105": { label: "Temp. motor",   color: "#f59e0b", unit: "°C" },
  "0142": { label: "Tensão bat.",   color: "#a78bfa", unit: "V" },
  "0104": { label: "Carga motor",   color: "#22c55e", unit: "%" },
  "0111": { label: "Acelerador",    color: "#f97316", unit: "%" },
  "010F": { label: "Temp. admissão",color: "#fb7185", unit: "°C" },
  "012F": { label: "Combustível",   color: "#facc15", unit: "%" },
};

function toPdfSession(s: SessionLite): ObdPdfSession {
  const summary = (s.summary ?? {}) as ObdPdfSession["summary"];
  const dtcs = Array.isArray(s.dtcs) ? (s.dtcs as string[]) : [];
  return {
    id: s.id, started_at: s.started_at, ended_at: s.ended_at,
    vin: s.vin, protocol: s.protocol, dtcs, summary,
  };
}

export function SessionDetailModal({
  vehicleId, session, allSessions, vehicleLabel, onClose,
}: {
  vehicleId: number;
  session: SessionLite;
  allSessions: SessionLite[];
  vehicleLabel?: string;
  onClose: () => void;
}) {
  const [samples, setSamples] = useState<SamplePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [compareWith, setCompareWith] = useState<number | "">("");
  const [compareSession, setCompareSession] = useState<SessionLite | null>(null);
  void vehicleId;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    supabase
      .from("obd_samples")
      .select("ts, pid, value_num")
      .eq("session_id", session.id)
      .order("ts", { ascending: true })
      .limit(2000)
      .then(({ data }) => { if (alive) { setSamples((data ?? []) as SamplePoint[]); setLoading(false); } });
    return () => { alive = false; };
  }, [session.id]);

  useEffect(() => {
    if (!compareWith) { setCompareSession(null); return; }
    const s = allSessions.find((x) => x.id === compareWith);
    setCompareSession(s ?? null);
  }, [compareWith, allSessions]);

  // Agrupa amostras por PID para gerar séries
  const series = useMemo(() => {
    const byPid: Record<string, Array<{ t: number; v: number }>> = {};
    const t0 = samples[0] ? new Date(samples[0].ts).getTime() : 0;
    for (const s of samples) {
      if (s.value_num === null) continue;
      const tSec = Math.round((new Date(s.ts).getTime() - t0) / 1000);
      (byPid[s.pid] ||= []).push({ t: tSec, v: Number(s.value_num) });
    }
    return Object.entries(byPid)
      .filter(([pid]) => PID_LABELS[pid])
      .map(([pid, points]) => ({ pid, points, meta: PID_LABELS[pid] }));
  }, [samples]);

  const downloadSinglePdf = () => {
    const blob = generateSessionPdf(toPdfSession(session), { vehicleLabel });
    downloadPdf(blob, `obd-sessao-${session.id}-${new Date(session.started_at).toISOString().slice(0,10)}.pdf`);
    toast.success("PDF gerado.");
  };

  const downloadComparisonPdf = () => {
    if (!compareSession) { toast.error("Escolha uma sessão para comparar."); return; }
    const blob = generateComparisonPdf(toPdfSession(compareSession), toPdfSession(session), { vehicleLabel });
    downloadPdf(blob, `obd-comparacao-${compareSession.id}-vs-${session.id}.pdf`);
    toast.success("PDF de comparação gerado.");
  };

  const downloadSampleCsv = () => {
    if (samples.length === 0) { toast.error("Sem amostras para exportar."); return; }
    const csv = buildSessionCsv(samples as unknown as Parameters<typeof buildSessionCsv>[0]);
    downloadCsv(csv, `obd-sessao-${session.id}-${new Date(session.started_at).toISOString().slice(0,10)}.csv`);
    toast.success("CSV exportado.");
  };

  // ─── Compartilhar com oficina (passo 5) ───
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareExpiresAt, setShareExpiresAt] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const createShare = async () => {
    setSharing(true);
    try {
      const { token, expiresAt } = await createObdSessionShare({ data: { sessionId: session.id, expiresInDays: 14 } });
      const url = `${window.location.origin}/obd/compartilhado/${token}`;
      setShareUrl(url);
      setShareExpiresAt(expiresAt);
      try { await navigator.clipboard.writeText(url); } catch { /* sem clipboard */ }
      toast.success("Link de oficina gerado e copiado.", {
        description: `Válido por 14 dias · expira em ${new Date(expiresAt).toLocaleString("pt-BR")}`,
      });
    } catch (e) {
      toast.error("Não foi possível gerar o link.", { description: String((e as Error)?.message ?? e) });
    } finally {
      setSharing(false);
    }
  };
  const revokeShare = async () => {
    setSharing(true);
    try {
      await revokeObdSessionShare({ data: { sessionId: session.id } });
      setShareUrl(null);
      setShareExpiresAt(null);
      toast.success("Link revogado. Oficina perdeu acesso.");
    } catch (e) {
      toast.error("Falha ao revogar.", { description: String((e as Error)?.message ?? e) });
    } finally {
      setSharing(false);
    }
  };

  const dtcsA = compareSession ? (Array.isArray(compareSession.dtcs) ? (compareSession.dtcs as string[]) : []) : [];
  const dtcsB = Array.isArray(session.dtcs) ? (session.dtcs as string[]) : [];
  const novosDtcs = dtcsB.filter((c) => !dtcsA.includes(c));
  const resolvidosDtcs = dtcsA.filter((c) => !dtcsB.includes(c));

  return (
    <div className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-zinc-950 text-zinc-100 w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-emerald-500/30 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        style={{ boxShadow: "0 0 40px -10px rgba(34,197,94,.5)" }}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 p-4 border-b border-emerald-500/20">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.22em] font-black text-emerald-400">Sessão OBD2</p>
            <h3 className="text-lg font-black truncate">#{session.id} · {new Date(session.started_at).toLocaleString("pt-BR")}</h3>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/5 hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {/* Resumo */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <Info label="VIN" value={session.vin ?? "—"} />
            <Info label="Protocolo" value={session.protocol ?? "—"} />
            <Info label="DTCs nesta sessão" value={dtcsB.length === 0 ? "Nenhum" : dtcsB.join(", ")} accent={dtcsB.length ? "#ef4444" : "#22c55e"} />
            <Info label="Amostras" value={String(samples.length)} />
          </div>

          {/* Relatório da viagem (passo 13) — derivado das amostras reais */}
          {!loading && samples.length > 0 && (
            <TripReportCard samples={samples} />
          )}

          {/* Comparar */}
          <div className="rounded-2xl p-3 border border-cyan-500/30 bg-cyan-500/5">
            <div className="flex items-center gap-2 mb-2">
              <GitCompare className="w-4 h-4 text-cyan-400" />
              <p className="text-[12px] font-black text-cyan-200">Comparar com outra sessão</p>
            </div>
            <select
              value={compareWith}
              onChange={(e) => setCompareWith(e.target.value ? Number(e.target.value) : "")}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-[12px] text-white"
            >
              <option value="">— escolher sessão —</option>
              {allSessions.filter((s) => s.id !== session.id).map((s) => (
                <option key={s.id} value={s.id}>#{s.id} — {new Date(s.started_at).toLocaleString("pt-BR")}</option>
              ))}
            </select>

            {compareSession && (
              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg p-2 bg-red-500/10 border border-red-500/30">
                  <p className="font-black text-red-300">Novos (B)</p>
                  <p className="text-red-200">{novosDtcs.length ? novosDtcs.join(", ") : "—"}</p>
                </div>
                <div className="rounded-lg p-2 bg-emerald-500/10 border border-emerald-500/30">
                  <p className="font-black text-emerald-300">Resolvidos</p>
                  <p className="text-emerald-200">{resolvidosDtcs.length ? resolvidosDtcs.join(", ") : "—"}</p>
                </div>
              </div>
            )}
          </div>

          {/* Gráficos evolutivos */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] font-black text-emerald-400 mb-2">Evolução durante a sessão</p>
            {loading ? (
              <div className="py-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto text-emerald-400" /></div>
            ) : series.length === 0 ? (
              <div className="py-8 text-center text-[12px] text-zinc-400 border border-zinc-800 rounded-2xl">
                Sem amostras gravadas para esta sessão.
              </div>
            ) : (
              <div className="space-y-3">
                {series.map(({ pid, points, meta }) => (
                  <div key={pid} className="rounded-2xl p-3 bg-white/5 border border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[12px] font-black" style={{ color: meta.color }}>{meta.label} <span className="text-[10px] text-zinc-500">({meta.unit})</span></p>
                      <span className="text-[10px] text-zinc-500">{points.length} pts</span>
                    </div>
                    <div className="h-36">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={points}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                          <XAxis dataKey="t" tick={{ fontSize: 9, fill: "#a1a1aa" }} label={{ value: "s", position: "insideBottomRight", offset: -2, fill: "#71717a", fontSize: 9 }} />
                          <YAxis tick={{ fontSize: 9, fill: "#a1a1aa" }} />
                          <Tooltip contentStyle={{ background: "#09090b", border: `1px solid ${meta.color}55`, borderRadius: 8, fontSize: 11 }} />
                          <Line type="monotone" dataKey="v" stroke={meta.color} strokeWidth={1.8} dot={false} isAnimationActive={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Compartilhar com oficina (passo 5) — read-only por token */}
          <div className="rounded-2xl p-3 border border-emerald-500/30 bg-emerald-500/5">
            <div className="flex items-center gap-2 mb-2">
              <Share2 className="w-4 h-4 text-emerald-300" />
              <p className="text-[12px] font-black text-emerald-200">Compartilhar com a oficina (somente leitura)</p>
            </div>
            {shareUrl ? (
              <div className="space-y-2">
                <div className="text-[11px] text-emerald-100/80 break-all rounded-lg bg-black/30 border border-emerald-500/20 p-2 font-mono">
                  {shareUrl}
                </div>
                {shareExpiresAt && (
                  <p className="text-[10px] text-emerald-300/80">Expira em {new Date(shareExpiresAt).toLocaleString("pt-BR")}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" className="border-emerald-500/40 text-emerald-200"
                    onClick={() => { void navigator.clipboard.writeText(shareUrl); toast.success("Copiado."); }}>
                    <Copy className="w-4 h-4 mr-1" /> Copiar
                  </Button>
                  <Button size="sm" variant="outline" className="border-red-500/40 text-red-200"
                    disabled={sharing} onClick={revokeShare}>
                    <ShieldOff className="w-4 h-4 mr-1" /> Revogar
                  </Button>
                </div>
              </div>
            ) : (
              <Button size="sm" disabled={sharing} onClick={createShare}
                className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black">
                <Share2 className="w-4 h-4 mr-1" /> {sharing ? "Gerando..." : "Gerar link para oficina"}
              </Button>
            )}
            <p className="text-[10px] text-zinc-400 mt-2">
              Quem tiver o link verá apenas esta sessão (DTCs, séries reais e metadados). Sem acesso ao restante do veículo. Você pode revogar a qualquer momento.
            </p>
          </div>
        </div>



        {/* Footer */}
        <div className="shrink-0 p-3 border-t border-emerald-500/20 flex flex-wrap gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button onClick={downloadSinglePdf} size="sm" className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black">
            <FileDown className="w-4 h-4 mr-1" /> Baixar PDF
          </Button>
          <Button onClick={downloadSampleCsv} size="sm" variant="outline" className="border-emerald-500/40 text-emerald-300">
            <FileDown className="w-4 h-4 mr-1" /> CSV bruto
          </Button>
          {compareSession && (
            <Button onClick={downloadComparisonPdf} size="sm" variant="outline" className="border-cyan-500/50 text-cyan-300">
              <FileDown className="w-4 h-4 mr-1" /> PDF comparação
            </Button>
          )}
          <Button onClick={onClose} size="sm" variant="ghost" className="ml-auto">Fechar</Button>
        </div>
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
