// Painel de log bruto do ELM327: lista compacta + ações exportar/limpar.
// Renderiza apenas as últimas N linhas para não travar; o export usa o buffer
// completo via exportRawLogText().
import { useEffect, useState } from "react";
import { Download, Trash2, ScrollText, Package } from "lucide-react";
import {
  downloadRawLog,
  downloadManufacturerBundle,
  clearRawLog,
  subscribeRawLog,
  type RawLogEntry,
} from "@/lib/obd/raw-log";
import {
  getObdConnection,
  getObdStatus,
  getObdLiveSnapshot,
  getObdSupportedPids,
} from "@/lib/obd/live-session";

const VISIBLE_TAIL = 80;

const DIR_COLOR: Record<string, string> = {
  tx: "#3b82f6",
  rx: "#22c55e",
  info: "#a1a1aa",
  error: "#ef4444",
};

function fmtTime(ts: number) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}.${String(d.getMilliseconds()).padStart(3, "0")}`;
}

export function RawLogCard() {
  const [entries, setEntries] = useState<RawLogEntry[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const off = subscribeRawLog((list) => setEntries(list.slice(-VISIBLE_TAIL)));
    return () => { off(); };
  }, []);

  const total = entries.length === VISIBLE_TAIL ? `≥${VISIBLE_TAIL}` : String(entries.length);
  const lastRx = [...entries].reverse().find((e) => e.dir === "rx");

  const onExport = () => {
    const conn = getObdConnection();
    downloadRawLog({
      deviceName: conn?.deviceName,
      transport: conn?.transport,
    });
  };

  const onExportBundle = () => {
    const conn = getObdConnection();
    const snap = getObdLiveSnapshot();
    const supported = Array.from(getObdSupportedPids());
    const readings = Object.entries(snap.pids).map(([pid, r]) => ({
      pid,
      label: r.label,
      value: r.value,
      unit: r.unit,
      ts: r.ts,
      state: r.state,
    }));
    downloadManufacturerBundle({
      vehicleId: snap.vehicleId ?? null,
      deviceName: conn?.deviceName,
      transport: conn?.transport,
      supportedPids: supported,
      lastReadings: readings,
    });
  };

  return (
    <div
      className="rounded-3xl p-4"
      style={{
        background: "color-mix(in oklab, var(--obd-surface, #ffffff) 94%, transparent)",
        border: "1px solid var(--obd-border, #f4f4f5)",
      }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "#3b82f615", color: "#3b82f6" }}>
            <ScrollText className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] font-black" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>
              Log bruto ELM327
            </p>
            <p className="text-xs" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>
              {entries.length === 0
                ? getObdStatus() === "connected" ? "Aguardando tráfego…" : "Sem sessão ativa"
                : `${total} entradas visíveis · última RX ${lastRx ? fmtTime(lastRx.ts) : "—"}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setOpen((o) => !o)}
            className="px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-[0.12em]"
            style={{ background: "var(--obd-border, #f4f4f5)", color: "var(--obd-fg, #18181b)" }}
          >
            {open ? "Ocultar" : "Ver"}
          </button>
          <button
            onClick={onExport}
            disabled={entries.length === 0}
            className="px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-[0.12em] inline-flex items-center gap-1 disabled:opacity-40"
            style={{ background: "#3b82f6", color: "#fff" }}
            title="Baixar log da sessão como .txt"
          >
            <Download className="w-3 h-3" /> Exportar
          </button>
          <button
            onClick={onExportBundle}
            disabled={entries.length === 0}
            className="px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-[0.12em] inline-flex items-center gap-1 disabled:opacity-40"
            style={{ background: "#10b981", color: "#fff" }}
            title="Bundle completo (log + DTCs + PIDs suportados + leituras) para fabricante/suporte"
          >
            <Package className="w-3 h-3" /> Pacote fabricante
          </button>
          <button
            onClick={() => { if (confirm("Limpar log bruto desta sessão?")) clearRawLog(); }}
            disabled={entries.length === 0}
            className="w-8 h-8 rounded-xl inline-flex items-center justify-center disabled:opacity-40"
            style={{ background: "var(--obd-border, #f4f4f5)", color: "var(--obd-fg-muted, #a1a1aa)" }}
            title="Limpar log"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {open && (
        <div
          className="mt-3 rounded-2xl p-2 font-mono text-[10.5px] leading-snug max-h-72 overflow-auto"
          style={{ background: "#0b0f13", color: "#e4e4e7", border: "1px solid #1f2937" }}
        >
          {entries.length === 0 ? (
            <p className="px-2 py-3 text-zinc-500">Nenhuma entrada ainda.</p>
          ) : entries.map((e) => (
            <div key={e.seq} className="px-2 py-0.5 flex gap-2 whitespace-pre overflow-hidden">
              <span className="text-zinc-500">{fmtTime(e.ts)}</span>
              <span className="font-black w-8" style={{ color: DIR_COLOR[e.dir] ?? "#a1a1aa" }}>
                {e.dir.toUpperCase()}
              </span>
              <span className="text-zinc-300 w-12">{e.cmd ?? ""}</span>
              {e.latencyMs != null && (
                <span className="text-zinc-500 w-16">{e.latencyMs}ms</span>
              )}
              <span className="flex-1 text-zinc-100 break-all">{e.payload}</span>
            </div>
          ))}
        </div>
      )}

      <p className="text-[10px] mt-2" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>
        Cada comando enviado ao dongle e a resposta da ECU ficam aqui, com latência. Use o arquivo .txt para auditar leituras ou abrir chamado de suporte.
      </p>
    </div>
  );
}
