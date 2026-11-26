// Painel de controle do compartilhamento OBD ao vivo.
// Deixa o dono do veículo criar/revogar links e copiar a URL para a oficina.
import { useCallback, useEffect, useState } from "react";
import { Radio, Copy, Check, X, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import {
  createObdLiveShare,
  revokeObdLiveShare,
  listObdLiveShares,
} from "@/lib/obd/live-share.functions";
import {
  startLiveShareBroadcast,
  stopLiveShareBroadcast,
  getActiveLiveShareToken,
  subscribeLiveShareViewerCount,
} from "@/lib/obd/live-share-broadcaster";

type ShareRow = {
  token: string;
  vehicle_label: string | null;
  note: string | null;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  active: boolean;
};

function shareUrl(token: string): string {
  if (typeof window === "undefined") return `/obd/ao-vivo/${token}`;
  return `${window.location.origin}/obd/ao-vivo/${token}`;
}

function fmtRemaining(expiresAt: string, now: number) {
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return "expirado";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  if (h > 0) return `${h}h ${m}min restantes`;
  return `${m}min restantes`;
}

export function ObdLiveSharePanel({ vehicleId }: { vehicleId: number }) {
  const [rows, setRows] = useState<ShareRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(4);
  const [note, setNote] = useState("");
  const [broadcastingToken, setBroadcastingToken] = useState<string | null>(() => getActiveLiveShareToken());
  const [now, setNow] = useState(Date.now());
  const [viewerCount, setViewerCount] = useState(0);

  useEffect(() => subscribeLiveShareViewerCount(setViewerCount), []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listObdLiveShares({ data: { vehicleId } });
      setRows(data as ShareRow[]);
    } catch (e) {
      toast.error("Não foi possível carregar seus links ao vivo.");
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await createObdLiveShare({
        data: { vehicleId, expiresInHours: duration, note: note.trim() || null },
      });
      await startLiveShareBroadcast(res.token, { vehicleLabel: res.vehicleLabel });
      setBroadcastingToken(res.token);
      toast.success("Link ao vivo criado. Já está transmitindo.");
      setNote("");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao criar link.");
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (token: string) => {
    try {
      await revokeObdLiveShare({ data: { token } });
      if (broadcastingToken === token) {
        await stopLiveShareBroadcast();
        setBroadcastingToken(null);
      }
      toast.success("Compartilhamento encerrado.");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao revogar.");
    }
  };

  const handleCopy = async (token: string) => {
    try {
      await navigator.clipboard.writeText(shareUrl(token));
      setCopied(token);
      window.setTimeout(() => setCopied((cur) => (cur === token ? null : cur)), 1800);
      toast.success("Link copiado.");
    } catch { toast.error("Não foi possível copiar."); }
  };

  const handleToggleBroadcast = async (row: ShareRow) => {
    if (broadcastingToken === row.token) {
      await stopLiveShareBroadcast();
      setBroadcastingToken(null);
      toast.info("Transmissão pausada. O link continua ativo.");
    } else {
      await startLiveShareBroadcast(row.token, { vehicleLabel: row.vehicle_label ?? undefined });
      setBroadcastingToken(row.token);
      toast.success("Transmissão iniciada.");
    }
  };

  return (
    <div className="rounded-3xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-4">
      <header className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
          <Radio className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.2em] font-black text-emerald-400">Compartilhar ao vivo</p>
          <h3 className="text-base font-black leading-tight">Deixe a oficina ler seu OBD remotamente</h3>
          <p className="text-[12px] text-zinc-400 mt-1">
            Gera um link seguro que mostra os PIDs em tempo real. Só leitura — nenhum comando é enviado ao veículo.
          </p>
        </div>
      </header>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <label className="text-[11px] font-black text-zinc-400 uppercase tracking-wider">Válido por</label>
          <select
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="text-sm rounded-lg bg-zinc-900 border border-zinc-700 px-2 py-1"
          >
            <option value={1}>1 hora</option>
            <option value={2}>2 horas</option>
            <option value={4}>4 horas</option>
            <option value={8}>8 horas</option>
            <option value={24}>24 horas</option>
            <option value={72}>3 dias</option>
          </select>
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nota opcional (ex.: Oficina Silva – luz da injeção)"
          maxLength={200}
          className="w-full text-sm rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2 placeholder:text-zinc-600"
        />
        <button
          type="button"
          onClick={handleCreate}
          disabled={creating}
          className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-900 font-black text-sm py-2.5 flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
          Gerar link e iniciar transmissão
        </button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-black uppercase tracking-wider text-zinc-400">Links ativos</p>
          {loading && <Loader2 className="w-3 h-3 animate-spin text-zinc-500" />}
        </div>
        {rows.length === 0 && !loading ? (
          <p className="text-xs text-zinc-500">Nenhum link criado ainda.</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => {
              const isCurrent = broadcastingToken === r.token;
              return (
                <li key={r.token} className={`rounded-2xl border p-3 space-y-2 ${r.active ? "bg-zinc-900/60 border-zinc-800" : "bg-zinc-900/30 border-zinc-800/60 opacity-70"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-black truncate">{r.note || "Sem descrição"}</p>
                      <p className="text-[11px] text-zinc-500">
                        {r.active ? fmtRemaining(r.expires_at, now) : (r.revoked_at ? "revogado" : "expirado")}
                      </p>
                    </div>
                    {r.active && isCurrent && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/40">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        transmitindo · {viewerCount} {viewerCount === 1 ? "assistindo" : "assistindo"}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      readOnly
                      value={shareUrl(r.token)}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 text-[11px] rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-zinc-300"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopy(r.token)}
                      className="rounded-lg border border-zinc-700 hover:border-zinc-500 px-2 py-1.5 text-zinc-300"
                      aria-label="Copiar link"
                    >
                      {copied === r.token ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                  {r.active && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleBroadcast(r)}
                        className={`text-[11px] font-black px-3 py-1.5 rounded-lg border ${isCurrent ? "border-amber-500/40 text-amber-400 bg-amber-500/10" : "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"}`}
                      >
                        {isCurrent ? "Pausar transmissão" : "Transmitir agora"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRevoke(r.token)}
                        className="text-[11px] font-black px-3 py-1.5 rounded-lg border border-red-500/40 text-red-400 bg-red-500/10 flex items-center gap-1"
                      >
                        <X className="w-3 h-3" /> Revogar
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}