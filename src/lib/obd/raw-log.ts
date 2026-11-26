// Buffer circular do tráfego ELM327 (request/response + latência + timestamp).
//
// Existe para auditoria profissional: permite ao usuário/suporte/dev provar
// EXATAMENTE o que o app pediu à ECU e o que voltou — sem isso é impossível
// validar fórmulas, reproduzir bugs de leitura ou justificar um diagnóstico.
//
// Não persiste no servidor: fica em memória + localStorage (truncado) e pode
// ser exportado como .txt pelo usuário. Sem PII além do VIN (que o usuário
// já vê na própria UI). Nunca registra credenciais.

export type RawLogDirection = "tx" | "rx" | "info" | "error";

export interface RawLogEntry {
  /** Sequência monotônica desde o boot do módulo. */
  seq: number;
  /** Epoch ms. */
  ts: number;
  /** tx = comando enviado; rx = resposta do dongle; info/error = metadados. */
  dir: RawLogDirection;
  /** Comando original (para tx/rx). Ex.: "010C". */
  cmd?: string;
  /** Conteúdo bruto sem CR/LF/prompt. */
  payload: string;
  /** Latência ms entre tx e rx (apenas em entradas rx). */
  latencyMs?: number;
}

const MAX_ENTRIES = 2000; // ~30 min a 1 poll/s; suficiente para qualquer suporte
const STORAGE_KEY = "volticar-obd-rawlog";

let buffer: RawLogEntry[] = (() => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-MAX_ENTRIES) : [];
  } catch { return []; }
})();
let seq = buffer.length > 0 ? buffer[buffer.length - 1].seq + 1 : 1;

type Listener = (entries: RawLogEntry[]) => void;
const listeners = new Set<Listener>();

let persistTimer: number | null = null;
function schedulePersist() {
  if (typeof window === "undefined") return;
  if (persistTimer !== null) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    try {
      // Persiste só os últimos 500 para não estourar localStorage (5 MB).
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(buffer.slice(-500)));
    } catch { /* ignore quota */ }
  }, 1500);
}

function notify() {
  listeners.forEach((listener) => listener(buffer));
}

export function appendRawLog(entry: Omit<RawLogEntry, "seq" | "ts"> & { ts?: number }): RawLogEntry {
  const full: RawLogEntry = {
    seq: seq++,
    ts: entry.ts ?? Date.now(),
    dir: entry.dir,
    cmd: entry.cmd,
    payload: entry.payload,
    latencyMs: entry.latencyMs,
  };
  buffer.push(full);
  if (buffer.length > MAX_ENTRIES) buffer = buffer.slice(-MAX_ENTRIES);
  schedulePersist();
  notify();
  return full;
}

export function getRawLog(): RawLogEntry[] {
  return buffer;
}

export function clearRawLog() {
  buffer = [];
  seq = 1;
  if (typeof window !== "undefined") {
    try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  }
  notify();
}

export function subscribeRawLog(listener: Listener) {
  listeners.add(listener);
  listener(buffer);
  return () => listeners.delete(listener);
}

function pad2(n: number) { return String(n).padStart(2, "0"); }
function pad3(n: number) { return String(n).padStart(3, "0"); }

function fmtTs(ts: number): string {
  const d = new Date(ts);
  return (
    `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ` +
    `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}.${pad3(d.getMilliseconds())}`
  );
}

/**
 * Serializa o log para um .txt legível.
 * Formato:
 *   2026-06-26 14:03:11.482  TX   010C
 *   2026-06-26 14:03:11.563  RX   010C  (81 ms)  41 0C 1A F8
 */
export function exportRawLogText(meta?: { vehicleId?: number | null; deviceName?: string; transport?: string }): string {
  const header = [
    "# VoltiCar — OBD raw session log",
    `# Exportado em: ${fmtTs(Date.now())}`,
    meta?.vehicleId != null ? `# Veículo: ${meta.vehicleId}` : null,
    meta?.deviceName ? `# Dongle: ${meta.deviceName}` : null,
    meta?.transport ? `# Transporte: ${meta.transport}` : null,
    `# Entradas: ${buffer.length}`,
    "# Formato: <timestamp> <DIR> <cmd> [(latência)]  <payload>",
    "",
  ].filter(Boolean).join("\n");

  const lines = buffer.map((e) => {
    const dir = e.dir.toUpperCase().padEnd(5);
    const cmd = (e.cmd ?? "").padEnd(6);
    const lat = e.latencyMs != null ? `(${e.latencyMs} ms)`.padEnd(10) : "".padEnd(10);
    return `${fmtTs(e.ts)}  ${dir} ${cmd} ${lat} ${e.payload}`;
  });

  return `${header}\n${lines.join("\n")}\n`;
}

/** Dispara download do log como arquivo .txt no navegador. */
export function downloadRawLog(meta?: { vehicleId?: number | null; deviceName?: string; transport?: string }) {
  if (typeof window === "undefined") return;
  const text = exportRawLogText(meta);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const d = new Date();
  const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
  a.href = url;
  a.download = `volticar-obd-${stamp}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Pacote para fabricante / suporte técnico: bundle único em texto com
 * - cabeçalho identificador (VIN, protocolo, dongle, transporte, user-agent),
 * - DTCs presentes,
 * - lista de PIDs suportados (resposta real do PID Discovery SAE J1979),
 * - últimas leituras válidas por PID,
 * - log bruto completo do ELM327.
 * Tudo a partir de dados reais — nada é inventado. Se um campo é desconhecido
 * aparece como "n/d" e não como zero.
 */
export interface ManufacturerBundleMeta {
  vehicleId?: number | null;
  vehicleLabel?: string | null;
  vin?: string | null;
  protocol?: string | null;
  deviceName?: string;
  transport?: string;
  supportedPids?: string[];
  dtcs?: string[];
  lastReadings?: Array<{ pid: string; label: string; value: number | null; unit: string; ts: number; state: string }>;
}

export function exportRawLogManufacturerBundle(meta: ManufacturerBundleMeta): string {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "n/d";
  const lines: string[] = [];
  lines.push("================================================================");
  lines.push(" VoltiCar — Pacote de diagnóstico OBD-II para fabricante/suporte");
  lines.push("================================================================");
  lines.push(`Exportado em : ${fmtTs(Date.now())}`);
  lines.push(`Veículo (id) : ${meta.vehicleId ?? "n/d"}`);
  lines.push(`Veículo      : ${meta.vehicleLabel ?? "n/d"}`);
  lines.push(`VIN          : ${meta.vin ?? "n/d"}`);
  lines.push(`Protocolo    : ${meta.protocol ?? "n/d"}`);
  lines.push(`Dongle       : ${meta.deviceName ?? "n/d"}`);
  lines.push(`Transporte   : ${meta.transport ?? "n/d"}`);
  lines.push(`User-Agent   : ${ua}`);
  lines.push("");
  lines.push("---------------- DTCs presentes (Mode 03) ----------------------");
  if (meta.dtcs && meta.dtcs.length > 0) {
    for (const d of meta.dtcs) lines.push(`  • ${d}`);
  } else {
    lines.push("  (nenhum reportado pela ECU)");
  }
  lines.push("");
  lines.push("---------------- PIDs suportados (SAE J1979) -------------------");
  if (meta.supportedPids && meta.supportedPids.length > 0) {
    const grouped = meta.supportedPids.slice().sort();
    for (let i = 0; i < grouped.length; i += 8) {
      lines.push("  " + grouped.slice(i, i + 8).join("  "));
    }
  } else {
    lines.push("  (descoberta não executada ou ECU não respondeu)");
  }
  lines.push("");
  lines.push("---------------- Últimas leituras reais por PID ----------------");
  if (meta.lastReadings && meta.lastReadings.length > 0) {
    for (const r of meta.lastReadings) {
      const v = r.value != null && Number.isFinite(r.value) ? `${r.value} ${r.unit}` : `— (${r.state})`;
      lines.push(`  ${r.pid}  ${r.label.padEnd(22)} ${v}  @ ${fmtTs(r.ts)}`);
    }
  } else {
    lines.push("  (sem leituras gravadas neste momento)");
  }
  lines.push("");
  lines.push("---------------- Log bruto ELM327 ------------------------------");
  lines.push(`Entradas: ${buffer.length}`);
  lines.push("Formato: <timestamp> <DIR> <cmd> [(latência)]  <payload>");
  lines.push("");
  for (const e of buffer) {
    const dir = e.dir.toUpperCase().padEnd(5);
    const cmd = (e.cmd ?? "").padEnd(6);
    const lat = e.latencyMs != null ? `(${e.latencyMs} ms)`.padEnd(10) : "".padEnd(10);
    lines.push(`${fmtTs(e.ts)}  ${dir} ${cmd} ${lat} ${e.payload}`);
  }
  lines.push("");
  lines.push("--- fim do pacote ---");
  return lines.join("\n") + "\n";
}

export function downloadManufacturerBundle(meta: ManufacturerBundleMeta) {
  if (typeof window === "undefined") return;
  const text = exportRawLogManufacturerBundle(meta);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const d = new Date();
  const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
  a.href = url;
  a.download = `volticar-obd-fabricante-${stamp}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

