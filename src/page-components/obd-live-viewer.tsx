// Visualização pública (read-only) de leitura OBD AO VIVO por token.
// Valida token via getObdLiveShareMeta; se ativo, assina o canal Realtime
// obd-live-<token> e mostra os PIDs enviados pelo motorista em tempo real.
// Sem histórico gravado, sem controle — apenas espelhamento.
import { useEffect, useState } from "react";
import { useParams } from "@tanstack/react-router";
import { Loader2, Radio, AlertTriangle, WifiOff } from "lucide-react";
import { getObdLiveShareMeta, type ObdLiveShareMeta } from "@/lib/obd/live-share.functions";
import {
  subscribeLiveShareViewer,
  type LiveShareBroadcastPayload,
  type LiveSharePidPayload,
} from "@/lib/obd/live-share-broadcaster";

const HIGHLIGHT_PIDS = ["010C", "010D", "0105", "0142", "015B", "0104", "0111", "010B", "010F", "012F", "0143", "015E"];

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleString("pt-BR"); } catch { return iso; }
}

function fmtValue(p: LiveSharePidPayload): string {
  if (p.value == null || !Number.isFinite(p.value)) return "—";
  const abs = Math.abs(p.value);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  return `${p.value.toFixed(digits)}${p.unit ? " " + p.unit : ""}`;
}

function stateBadge(state: string): { label: string; className: string } {
  switch (state) {
    case "ok":          return { label: "AO VIVO", className: "bg-emerald-500/15 text-emerald-500 border-emerald-500/40" };
    case "stale":       return { label: "atrasado", className: "bg-amber-500/15 text-amber-500 border-amber-500/40" };
    case "timeout":     return { label: "timeout",  className: "bg-red-500/15 text-red-500 border-red-500/40" };
    case "no-data":     return { label: "sem dados", className: "bg-zinc-500/15 text-zinc-400 border-zinc-500/40" };
    case "unsupported": return { label: "não suportado", className: "bg-zinc-500/15 text-zinc-500 border-zinc-500/40" };
    default:            return { label: state,      className: "bg-zinc-500/15 text-zinc-400 border-zinc-500/40" };
  }
}

export default function ObdLiveViewerPage() {
  const { token } = useParams({ from: "/obd/ao-vivo/$token" });
  const [meta, setMeta] = useState<ObdLiveShareMeta | null>(null);
  const [payload, setPayload] = useState<LiveShareBroadcastPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastPacketAt, setLastPacketAt] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getObdLiveShareMeta({ data: { token } })
      .then((res) => { if (alive) { setMeta(res); setLoading(false); } })
      .catch(() => { if (alive) { setMeta({ found: false, active: false, vehicleLabel: null, note: null, createdAt: null, expiresAt: null, reason: "not-found" }); setLoading(false); } });
    return () => { alive = false; };
  }, [token]);

  useEffect(() => {
    if (!meta?.active) return;
    const unsub = subscribeLiveShareViewer(token, (p) => {
      setPayload(p);
      setLastPacketAt(Date.now());
    });
    return unsub;
  }, [meta?.active, token]);

  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-300">
      <Loader2 className="w-5 h-5 animate-spin mr-2" /> Validando link…
    </div>
  );

  if (!meta || !meta.found || !meta.active) {
    const reasonLabel =
      meta?.reason === "expired" ? "Link expirado" :
      meta?.reason === "revoked" ? "Link revogado" :
      "Link inválido";
    const reasonBody =
      meta?.reason === "expired" ? "Este compartilhamento passou da validade. Peça um novo link ao proprietário do veículo." :
      meta?.reason === "revoked" ? "O proprietário do veículo encerrou este compartilhamento." :
      "Este link não existe ou nunca foi emitido.";
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950 px-6 text-zinc-200">
        <div className="max-w-md rounded-3xl bg-zinc-900 border border-zinc-800 p-6 text-center">
          <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-3" />
          <h1 className="text-lg font-black mb-1">{reasonLabel}</h1>
          <p className="text-sm text-zinc-400">{reasonBody}</p>
        </div>
      </div>
    );
  }

  const secSinceLast = lastPacketAt ? Math.floor((nowTick - lastPacketAt) / 1000) : null;
  const streaming = secSinceLast != null && secSinceLast <= 5;
  const pids = payload?.pids ?? [];
  const highlight = pids.filter((p) => HIGHLIGHT_PIDS.includes(p.pid.toUpperCase()));
  const rest = pids.filter((p) => !HIGHLIGHT_PIDS.includes(p.pid.toUpperCase()));

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 px-5 py-4 bg-zinc-900/60 backdrop-blur">
        <div className="max-w-5xl mx-auto flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] font-black text-emerald-400 flex items-center gap-1.5">
              <Radio className="w-3 h-3" /> Leitura OBD ao vivo · VoltiCar
            </p>
            <h1 className="text-xl font-black mt-1 truncate">{meta.vehicleLabel ?? "Veículo"}</h1>
            {meta.note ? <p className="text-xs text-zinc-400 mt-0.5">{meta.note}</p> : null}
            <p className="text-[11px] text-zinc-500 mt-1">Válido até {fmtDate(meta.expiresAt)}</p>
          </div>
          <div className="shrink-0 flex flex-col items-end gap-1">
            {streaming ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-black bg-emerald-500/15 text-emerald-400 border-emerald-500/40">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> AO VIVO
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-black bg-amber-500/15 text-amber-400 border-amber-500/40">
                <WifiOff className="w-3 h-3" /> {lastPacketAt ? `sem sinal há ${secSinceLast}s` : "aguardando motorista"}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-6 space-y-6">
        {pids.length === 0 ? (
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/50 p-8 text-center">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-zinc-500 mb-3" />
            <p className="text-sm text-zinc-400">
              Aguardando o motorista conectar o dongle OBD.
              <br />Assim que a leitura começar, os PIDs aparecem aqui em tempo real.
            </p>
          </div>
        ) : (
          <>
            <section>
              <p className="text-[10px] uppercase tracking-[0.2em] font-black text-zinc-500 mb-3">Principais</p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {highlight.map((p) => {
                  const badge = stateBadge(p.state);
                  return (
                    <div key={p.pid} className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <p className="text-[10px] uppercase tracking-widest text-zinc-500 truncate">{p.label}</p>
                        <span className={`text-[9px] px-1.5 py-0.5 rounded border font-black ${badge.className}`}>{badge.label}</span>
                      </div>
                      <p className="text-2xl font-black tabular-nums">{fmtValue(p)}</p>
                      <p className="text-[10px] text-zinc-600 mt-1">{p.pid}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {rest.length > 0 && (
              <section>
                <p className="text-[10px] uppercase tracking-[0.2em] font-black text-zinc-500 mb-3">Outros PIDs ativos ({rest.length})</p>
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 divide-y divide-zinc-800/70">
                  {rest.map((p) => {
                    const badge = stateBadge(p.state);
                    return (
                      <div key={p.pid} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-200">{p.label}</p>
                          <p className="text-[10px] text-zinc-500">{p.pid}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-black tabular-nums">{fmtValue(p)}</p>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded border font-black ${badge.className}`}>{badge.label}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}

        <p className="text-[11px] text-zinc-600 text-center pt-4">
          Somente leitura. Nenhum comando é enviado ao veículo por este link.
        </p>
      </main>
    </div>
  );
}