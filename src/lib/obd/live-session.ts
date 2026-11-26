import {
  connectElm327,
  connectElm327Serial,
  connectElm327Native,
  connectElm327NativeBle,
  tryConnectElm327BleAuto,
  tryConnectElm327SerialAuto,
  type Elm327Connection,
  type Elm327Transport,
  type ReadinessStatus,
  type FreezeFrame,
} from "@/lib/obd/elm327";
import { METRICS_CATALOG } from "@/lib/obd-metrics-catalog";
import { evaluateAlerts } from "@/lib/obd-customization.functions";
import {
  startObdSession,
  appendObdSamples,
  endObdSession,
} from "@/lib/obd-telemetry.functions";
import { syncWidgetValue } from "@/lib/native/widget-sync";
import {
  startObdLiveActivity,
  updateObdLiveActivity,
  endObdLiveActivity,
} from "@/lib/native/live-activity";

// Widget Android — throttle de 60s entre escritas.
let lastWidgetSync = 0;
function maybeSyncWidget(pid: string, value: number, unit: string, label: string) {
  const now = Date.now();
  if (now - lastWidgetSync < 60_000) return;
  // Prioridade: SoC (015B) > 12V (0142) > Temp motor (0105)
  if (!["015B", "0142", "0105"].includes(pid)) return;
  lastWidgetSync = now;
  const formatted =
    pid === "015B" ? `${Math.round(value)}%` :
    pid === "0142" ? `${value.toFixed(1)}V` :
    `${Math.round(value)}${unit}`;
  void syncWidgetValue({ label, value: formatted, vehicle: currentVehicleLabel || "Veículo" });
}
let currentVehicleLabel = "";
export function setWidgetVehicleLabel(label: string) { currentVehicleLabel = label; }

// Live Activity iOS — throttle de atualizações (Apple recomenda no maximo 1/s).
let lastLiveActivitySync = 0;
function maybeSyncLiveActivity(pid: string, value: number) {
  if (!["010C", "010D", "0142", "015B", "0105"].includes(pid)) return;
  const now = Date.now();
  if (now - lastLiveActivitySync < 1500) return;
  lastLiveActivitySync = now;
  const pids = liveSnapshot.pids;
  const rpm = pids["010C"]?.value;
  const speed = pids["010D"]?.value;
  const v12 = pids["0142"]?.value;
  const soc = pids["015B"]?.value;
  const coolant = pids["0105"]?.value;
  void updateObdLiveActivity({
    rpm: typeof rpm === "number" ? Math.round(rpm) : (pid === "010C" ? Math.round(value) : undefined),
    speedKmh: typeof speed === "number" ? Math.round(speed) : (pid === "010D" ? Math.round(value) : undefined),
    battery12v: typeof v12 === "number" ? Number(v12.toFixed(1)) : (pid === "0142" ? Number(value.toFixed(1)) : undefined),
    socPct: typeof soc === "number" ? Math.round(soc) : (pid === "015B" ? Math.round(value) : undefined),
    coolantC: typeof coolant === "number" ? Math.round(coolant) : (pid === "0105" ? Math.round(value) : undefined),
    status: "Conectado",
  });
}

export {
  isWebBluetoothSupported,
  isWebSerialSupported,
  SUPPORTED_PIDS,
  type Elm327Connection,
} from "@/lib/obd/elm327";

// PID (ex.: "015B") -> chave de métrica do catálogo (ex.: "soc").
// Usado para enviar as leituras ao avaliador de alertas no servidor.
const PID_TO_METRIC_KEY: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const m of METRICS_CATALOG) {
    if (m.source === "pid" && m.pid) map[m.pid.toUpperCase()] = m.key;
  }
  return map;
})();

export type ObdConnState = "disconnected" | "connecting" | "connected";

/**
 * Estado explícito de telemetria por PID (SAE J1979 + heurísticas locais):
 * - "ok"          : ECU respondeu com valor numérico válido.
 * - "no-data"     : PID foi consultado, mas nunca devolveu valor (resposta vazia / NO DATA).
 * - "timeout"     : N tentativas consecutivas sem resposta — provavelmente fora do barramento.
 * - "stale"       : última leitura ok aconteceu há > STALE_MS; valor antigo, não confiável agora.
 * - "unsupported" : PID Discovery confirmou que esta ECU não suporta o PID.
 *
 * Estados são derivados no engine e propagados na ObdLiveValue para que a UI
 * NUNCA mostre o último número como se fosse atual. Sem isso, um sensor que
 * congelou parece estar em "0" — viola a regra de seriedade do módulo.
 */
export type ObdReadingState = "ok" | "no-data" | "timeout" | "stale" | "unsupported";

/** Idade (ms) acima da qual uma leitura "ok" vira "stale". */
export const STALE_MS = 8000;
/** Tentativas consecutivas sem resposta para classificar como "timeout". */
export const TIMEOUT_ATTEMPTS = 3;

export type ObdLiveValue = {
  value: number | null;
  unit: string;
  label: string;
  raw?: string;
  ts: number;
  /** Última vez (ms epoch) que o PID respondeu com valor numérico. */
  lastSuccessTs?: number;
  /** Tentativas consecutivas sem resposta válida desde o último sucesso. */
  attempts?: number;
  /** Estado bruto vindo do engine. Use `resolveReadingState()` para derivar "stale" pela idade. */
  state: ObdReadingState;
};

export type ObdLiveSnapshot = {
  ts: number;
  vehicleId: number | null;
  deviceName?: string;
  transport?: Elm327Transport;
  pids: Record<string, ObdLiveValue>;
};

/**
 * Reavalia o estado de uma leitura levando em conta a idade do último sucesso.
 * - retorna "stale" se a última resposta ok foi há mais de STALE_MS.
 * - retorna o estado original em qualquer outro caso.
 */
export function resolveReadingState(reading: ObdLiveValue | undefined, now: number = Date.now()): ObdReadingState {
  if (!reading) return "no-data";
  if (reading.state === "ok" && reading.lastSuccessTs && now - reading.lastSuccessTs > STALE_MS) {
    return "stale";
  }
  return reading.state;
}


// Conjunto polled em rodízio. Inclui PIDs cobertos pelo catálogo de métricas
// para que SoC, combustível, temperatura da bateria, MAF, pressão, λ etc.
// apareçam realmente na UI assim que o dongle conectar.
// Catálogo COMPLETO de PIDs SAE J1979 Modo 01 com parser implementado em
// `pid-catalog.ts`. Probe tenta todos; UI só ativa os que a ECU responder
// com valor numérico válido (regra "nada inventado"). Ordem: PIDs de maior
// frequência de uso primeiro (RPM, velocidade, MAP, MAF, λ, temperaturas)
// para que os mostradores principais apareçam logo nos primeiros ciclos.
export const POLL_PIDS = [
  // Núcleo dinâmico — alta frequência
  "010C", "010D", "010B", "0110", "0111", "0104", "0105", "010F",
  "0142", "010E", "0143", "0145", "014C", "0149", "014A", "015A",
  // λ narrow-band + ajustes combustível + EGR/evap/tank
  "0144", "0106", "0107", "012C", "012D", "012E", "012F", "0152",
  "0151", "0159", "010A", "0122", "0123",
  // Sensores O₂ por banco (narrow-band)
  "0114", "0115", "0116", "0117", "0118", "0119", "011A", "011B",
  // λ wide-range (UEGO) por sensor
  "0134", "0135", "0136", "0137", "0138", "0139", "013A", "013B",
  // Pressões / boost / turbo
  "0133", "0170", "0174", "0166",
  // Temperaturas adicionais (ambiente, óleo, líq2, EGR, catalisadores, EGT)
  "0146", "015C", "0167", "016B", "013C", "013D", "013E", "013F", "0178", "0179",
  // Torque
  "0161", "0162", "0163",
  // Híbrido / SoC
  "015B",
  // Evap absolutas
  "0153", "0154", "0132",
  // Diagnóstico / tempos / distâncias / identificação OBD
  "0101", "0103", "011C", "011D", "011E", "011F", "0121",
  "0130", "0131", "014D", "014E", "017F",
  "015D", "015E", "015F", "019D", "0183",
];


type LiveListener = (payload: { pid: string; reading: ObdLiveValue; snapshot: ObdLiveSnapshot }) => void;
type StatusListener = (state: ObdConnState, connection: Elm327Connection | null) => void;
type SupportedListener = (supported: Set<string>) => void;

let connection: Elm327Connection | null = null;
let status: ObdConnState = "disconnected";
let currentVehicleId: number | null = null;
let liveSnapshot: ObdLiveSnapshot = { ts: Date.now(), vehicleId: null, pids: {} };
let pollTimer: number | null = null;
let pollInFlight = false;
let manualDisconnect = false;
// PIDs que a ECU efetivamente respondeu suportar via SAE J1979 PID Discovery.
// Vazio até o discovery rodar; a UI deve esconder cards de PIDs ausentes desse set.
let supportedPids: Set<string> = new Set();
let pollList: string[] = [];

const liveListeners = new Set<LiveListener>();
const statusListeners = new Set<StatusListener>();
const supportedListeners = new Set<SupportedListener>();

function writeStorage(key: string, value: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch { /* ignore */ }
}

function publishStatus(next: ObdConnState) {
  status = next;
  writeStorage("volticar-obd-status", next);
  if (connection) {
    writeStorage("volticar-obd-device", JSON.stringify({
      vehicleId: currentVehicleId,
      deviceName: connection.deviceName,
      transport: connection.transport,
      ts: Date.now(),
    }));
  } else {
    writeStorage("volticar-obd-device", null);
  }
  statusListeners.forEach((listener) => listener(status, connection));
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("obd:status", {
      detail: { status, vehicleId: currentVehicleId, deviceName: connection?.deviceName, transport: connection?.transport },
    }));
  }
}

function publishLive(pid: string, reading: ObdLiveValue) {
  liveSnapshot = {
    ts: Date.now(),
    vehicleId: currentVehicleId,
    deviceName: connection?.deviceName,
    transport: connection?.transport,
    pids: { ...liveSnapshot.pids, [pid]: reading },
  };
  writeStorage("volticar-obd-live", JSON.stringify(liveSnapshot));
  const payload = { pid, reading, snapshot: liveSnapshot };
  liveListeners.forEach((listener) => listener(payload));
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("obd:live", {
      detail: {
        vehicleId: currentVehicleId,
        pid,
        value: reading.value,
        unit: reading.unit,
        reading,
        snapshot: liveSnapshot.pids,
        ts: liveSnapshot.ts,
      },
    }));
  }
}

// ─── Avaliação de alertas (debounced) ───────────────────────────────
let alertsTimer: number | null = null;
let alertsInFlight = false;
function scheduleAlertEvaluation() {
  if (typeof window === "undefined") return;
  if (alertsTimer !== null) window.clearTimeout(alertsTimer);
  alertsTimer = window.setTimeout(async () => {
    alertsTimer = null;
    if (alertsInFlight) return;
    const vehicleId = currentVehicleId;
    if (!vehicleId) return;
    const pids = liveSnapshot.pids;
    const metrics: Record<string, number> = {};
    for (const [pid, reading] of Object.entries(pids)) {
      const key = PID_TO_METRIC_KEY[pid.toUpperCase()];
      if (!key || typeof reading.value !== "number" || !Number.isFinite(reading.value)) continue;
      metrics[key] = reading.value;
    }
    if (Object.keys(metrics).length === 0) return;
    alertsInFlight = true;
    try {
      await evaluateAlerts({ data: { vehicleId, metrics } });
    } catch { /* silenciar — alertas são best-effort */ }
    finally { alertsInFlight = false; }
  }, 4000);
}

function stopPolling() {
  if (pollTimer !== null && typeof window !== "undefined") {
    window.clearInterval(pollTimer);
  }
  pollTimer = null;
  pollInFlight = false;
  if (alertsTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(alertsTimer);
    alertsTimer = null;
  }
  // Garante que o buffer de telemetria seja drenado e a sessão fechada.
  void closeTelemetrySession();
}

// ─── Persistência de telemetria (obd_sessions / obd_samples) ─────────
// Cada conexão real cria uma sessão; leituras numéricas são bufferizadas
// e enviadas em batch a cada FLUSH_MS para não saturar a Data API.
type TelemetrySample = { pid: string; ts: number; valueNum: number };
let telemetrySessionId: number | null = null;
let telemetryStartInFlight = false;
let telemetryBuffer: TelemetrySample[] = [];
let telemetryFlushTimer: number | null = null;
const TELEMETRY_FLUSH_MS = 8000;
const TELEMETRY_BUFFER_MAX = 400;

async function ensureTelemetrySession(vehicleId: number, vin: string | null, protocol: string | null) {
  if (telemetrySessionId || telemetryStartInFlight) return;
  telemetryStartInFlight = true;
  try {
    const res = await startObdSession({ data: { vehicleId, vin, protocol } });
    telemetrySessionId = res.sessionId;
  } catch {
    telemetrySessionId = null; // best-effort: telemetria não bloqueia conexão
  } finally {
    telemetryStartInFlight = false;
  }
}

async function flushTelemetry(force = false) {
  if (!telemetrySessionId) return;
  if (telemetryBuffer.length === 0) return;
  if (!force && telemetryBuffer.length < 5) return;
  const batch = telemetryBuffer.splice(0, telemetryBuffer.length);
  try {
    await appendObdSamples({ data: { sessionId: telemetrySessionId, samples: batch } });
  } catch {
    // Falha de rede: descarta esse batch (não re-enfileira) para evitar
    // crescimento ilimitado se o backend ficar indisponível.
  }
}

function queueTelemetry(pid: string, value: number, ts: number) {
  if (!telemetrySessionId) return;
  telemetryBuffer.push({ pid: pid.toUpperCase(), ts, valueNum: value });
  if (telemetryBuffer.length >= TELEMETRY_BUFFER_MAX) {
    void flushTelemetry(true);
    return;
  }
  if (telemetryFlushTimer === null && typeof window !== "undefined") {
    telemetryFlushTimer = window.setTimeout(() => {
      telemetryFlushTimer = null;
      void flushTelemetry(true);
    }, TELEMETRY_FLUSH_MS);
  }
}

async function closeTelemetrySession() {
  if (telemetryFlushTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(telemetryFlushTimer);
    telemetryFlushTimer = null;
  }
  if (!telemetrySessionId) {
    telemetryBuffer = [];
    return;
  }
  await flushTelemetry(true);
  const sid = telemetrySessionId;
  telemetrySessionId = null;
  try {
    await endObdSession({ data: { sessionId: sid } });
    import("@/lib/rate-nudge").then((m) => m.maybeRequestReview("obd_session_completed")).catch(() => {});
  } catch { /* best-effort */ }
}

export function getActiveObdSessionId(): number | null {
  return telemetrySessionId;
}

function publishSupported(set: Set<string>) {
  supportedPids = set;
  pollList = POLL_PIDS.filter((pid) => set.has(pid.toUpperCase()));
  supportedListeners.forEach((listener) => listener(supportedPids));
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        "volticar-obd-supported",
        JSON.stringify(Array.from(supportedPids)),
      );
    } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent("obd:supported", {
      detail: { vehicleId: currentVehicleId, supported: Array.from(supportedPids) },
    }));
  }
}

async function runDiscovery(conn: Elm327Connection) {
  let declared = new Set<string>();
  try {
    declared = await conn.discoverSupportedPids();
  } catch {
    declared = new Set();
  }
  publishSupported(declared);
  // Probe — muitas ECUs respondem a PIDs que NÃO declararam no bitmap
  // 0100/0120/0140 (comportamento que o Torque explora). Tentamos cada PID
  // de POLL_PIDS uma vez e adicionamos os que devolverem valor numérico
  // real. Isso roda em paralelo com o início do polling.
  void (async () => {
    const union = new Set(declared);
    for (const pid of POLL_PIDS) {
      if (union.has(pid)) continue;
      if (!connection || connection !== conn) return;
      try {
        const result = await conn.readPid(pid);
        if (typeof result.value === "number" && Number.isFinite(result.value)) {
          union.add(pid);
          publishSupported(new Set(union));
        }
      } catch { /* PID não suportado — ignora */ }
    }
  })();
}

function startPolling(conn: Elm327Connection) {
  stopPolling();
  let idx = 0;
  let consecutiveErrors = 0;

  const tick = async () => {
    if (!connection || connection !== conn || pollInFlight) return;
    const list = pollList.length > 0 ? pollList : POLL_PIDS;
    pollInFlight = true;
    const pid = list[idx % list.length];
    idx++;
    const prev = liveSnapshot.pids[pid];
    try {
      const result = await conn.readPid(pid);
      consecutiveErrors = 0;
      const now = Date.now();
      const hasValue = typeof result.value === "number" && Number.isFinite(result.value);
      publishLive(pid, {
        value: result.value,
        unit: result.unit,
        label: result.label,
        raw: result.raw,
        ts: now,
        lastSuccessTs: hasValue ? now : prev?.lastSuccessTs,
        attempts: hasValue ? 0 : (prev?.attempts ?? 0) + 1,
        state: hasValue
          ? "ok"
          : ((prev?.attempts ?? 0) + 1 >= TIMEOUT_ATTEMPTS ? "timeout" : "no-data"),
      });
      if (hasValue && typeof result.value === "number") {
        queueTelemetry(pid, result.value, now);
        maybeSyncWidget(pid, result.value, result.unit ?? "", result.label ?? pid);
        maybeSyncLiveActivity(pid, result.value);
      }
      scheduleAlertEvaluation();
    } catch {
      consecutiveErrors++;
      // Publica falha como leitura explícita: preserva o último valor para
      // contexto, mas marca o estado para que a UI mostre "timeout" / "stale"
      // em vez de fingir que o número antigo é atual.
      const attempts = (prev?.attempts ?? 0) + 1;
      publishLive(pid, {
        value: prev?.value ?? null,
        unit: prev?.unit ?? "",
        label: prev?.label ?? pid,
        raw: prev?.raw,
        ts: Date.now(),
        lastSuccessTs: prev?.lastSuccessTs,
        attempts,
        state: prev?.lastSuccessTs
          ? (attempts >= TIMEOUT_ATTEMPTS ? "timeout" : "stale")
          : (attempts >= TIMEOUT_ATTEMPTS ? "timeout" : "no-data"),
      });
      if (consecutiveErrors >= 12) {
        publishStatus("connected");
      }
    } finally {
      pollInFlight = false;
    }
  };


  void tick();
  if (typeof window !== "undefined") {
    // Intervalo curto: o guard pollInFlight serializa as leituras, então o
    // ELM327 dita o ritmo real (responde 10-30 PIDs/s). LED do dongle pisca
    // contínuo, igual ao Torque, em vez de pulsar pausado.
    pollTimer = window.setInterval(tick, 60);
  }
}

export function getObdStatus() {
  return status;
}

export function getObdConnection() {
  return connection;
}

export function getObdLiveSnapshot() {
  return liveSnapshot;
}

export function subscribeObdStatus(listener: StatusListener) {
  statusListeners.add(listener);
  listener(status, connection);
  return () => statusListeners.delete(listener);
}

export function subscribeObdLive(listener: LiveListener) {
  liveListeners.add(listener);
  return () => liveListeners.delete(listener);
}

export function getObdSupportedPids(): Set<string> {
  return supportedPids;
}

export function subscribeObdSupported(listener: SupportedListener) {
  supportedListeners.add(listener);
  listener(supportedPids);
  return () => supportedListeners.delete(listener);
}

// ─── Identificação do veículo (SAE J1979 Mode 09) ────────────────────
export type ObdVehicleIdentification = {
  vin: string | null;
  ecuName: string | null;
  calId: string | null;
  cvn: string | null;
};
let vehicleIdent: ObdVehicleIdentification | null = null;
type IdentListener = (ident: ObdVehicleIdentification | null) => void;
const identListeners = new Set<IdentListener>();

function publishIdentification(ident: ObdVehicleIdentification) {
  vehicleIdent = ident;
  identListeners.forEach((l) => l(ident));
}

export function getObdVehicleIdentification(): ObdVehicleIdentification | null {
  return vehicleIdent;
}

export function subscribeObdIdentification(listener: IdentListener) {
  identListeners.add(listener);
  listener(vehicleIdent);
  return () => identListeners.delete(listener);
}

// ─── Diagnóstico estendido (Modos 03, 07, 0A, 0101, 02) ─────────────
export type ObdModeStatus = "ok" | "no-response";

/** Etapa corrente de uma varredura de diagnóstico (para feedback na UI). */
export type ObdScanStep =
  | "confirmed"
  | "pending"
  | "permanent"
  | "readiness"
  | "freeze"
  | "done";

export type ObdExtendedDiagnostics = {
  /** Modo 03 — confirmados (acendem a MIL). */
  confirmed: string[];
  pending: string[];
  permanent: string[];
  readiness: ReadinessStatus | null;
  freezeFrame: FreezeFrame | null;
  /** ts da última coleta concluída — null antes da primeira leitura. */
  lastUpdated: number | null;
  /** true enquanto uma varredura está em andamento (lista anterior descartada). */
  scanning: boolean;
  /** Resposta da central por modo — distingue "sem falhas" de "sem resposta". */
  modeStatus: {
    confirmed: ObdModeStatus | null;
    pending: ObdModeStatus | null;
    permanent: ObdModeStatus | null;
  };
};

function emptyExtendedDiagnostics(scanning = false): ObdExtendedDiagnostics {
  return {
    confirmed: [],
    pending: [],
    permanent: [],
    readiness: null,
    freezeFrame: null,
    lastUpdated: null,
    scanning,
    modeStatus: { confirmed: null, pending: null, permanent: null },
  };
}

let extendedDiag: ObdExtendedDiagnostics = emptyExtendedDiagnostics();
type ExtDiagListener = (diag: ObdExtendedDiagnostics) => void;
const extDiagListeners = new Set<ExtDiagListener>();

function publishExtendedDiagnostics(diag: ObdExtendedDiagnostics) {
  extendedDiag = diag;
  extDiagListeners.forEach((l) => l(diag));
}

export function getObdExtendedDiagnostics(): ObdExtendedDiagnostics {
  return extendedDiag;
}

export function subscribeObdExtendedDiagnostics(listener: ExtDiagListener) {
  extDiagListeners.add(listener);
  listener(extendedDiag);
  return () => extDiagListeners.delete(listener);
}

/**
 * Coleta sob demanda os modos de diagnóstico. A leitura anterior é DESCARTADA
 * antes de começar — nada de sobra da varredura passada na tela. Cada modo é
 * independente: sem resposta vira estado explícito ("no-response"), nunca uma
 * lista vazia disfarçada de "sem falhas".
 */
export async function refreshObdExtendedDiagnostics(
  onStep?: (step: ObdScanStep) => void,
): Promise<ObdExtendedDiagnostics> {
  if (!connection) {
    const empty = emptyExtendedDiagnostics();
    publishExtendedDiagnostics(empty);
    return empty;
  }
  // Zera a leitura exibida: a partir daqui só entra o que a central responder agora.
  publishExtendedDiagnostics(emptyExtendedDiagnostics(true));

  const conn = connection;
  let confirmed: string[] = [];
  let pending: string[] = [];
  let permanent: string[] = [];
  let readiness: ReadinessStatus | null = null;
  let freezeFrame: FreezeFrame | null = null;
  const modeStatus: ObdExtendedDiagnostics["modeStatus"] = {
    confirmed: null, pending: null, permanent: null,
  };

  onStep?.("confirmed");
  try { confirmed = await conn.readDtcs(); modeStatus.confirmed = "ok"; }
  catch { confirmed = []; modeStatus.confirmed = "no-response"; }

  onStep?.("pending");
  try { pending = await conn.readPendingDtcs(); modeStatus.pending = "ok"; }
  catch { pending = []; modeStatus.pending = "no-response"; }

  onStep?.("permanent");
  try { permanent = await conn.readPermanentDtcs(); modeStatus.permanent = "ok"; }
  catch { permanent = []; modeStatus.permanent = "no-response"; }

  onStep?.("readiness");
  try { readiness = await conn.readReadiness(); } catch { readiness = null; }

  onStep?.("freeze");
  try { freezeFrame = await conn.readFreezeFrame(); } catch { freezeFrame = null; }

  const next: ObdExtendedDiagnostics = {
    confirmed, pending, permanent, readiness, freezeFrame,
    lastUpdated: Date.now(), scanning: false, modeStatus,
  };
  publishExtendedDiagnostics(next);
  onStep?.("done");
  return next;
}



// ─── Mode 22 — leituras estendidas (catálogo de marca + custom user) ──
export type Mode22Reading = {
  /** Origem da leitura. */
  origin: "catalog" | "custom";
  /** Chave estável p/ React (cmd+label). */
  key: string;
  cmd: string;
  label: string;
  unit: string;
  value: number | null;
  raw: string;
  notAvailable: boolean;
  /** Citação da fonte (catálogo) ou nota do usuário (custom). */
  source: string | null;
  /** "official" / "community" / null (PIDs custom do usuário). */
  tier: "official" | "community" | null;
  ts: number;
};

let mode22Readings: Mode22Reading[] = [];
type Mode22Listener = (rows: Mode22Reading[]) => void;
const mode22Listeners = new Set<Mode22Listener>();

function publishMode22(rows: Mode22Reading[]) {
  mode22Readings = rows;
  mode22Listeners.forEach((l) => l(rows));
}

export function getObdMode22Readings(): Mode22Reading[] {
  return mode22Readings;
}

export function subscribeObdMode22(listener: Mode22Listener) {
  mode22Listeners.add(listener);
  listener(mode22Readings);
  return () => mode22Listeners.delete(listener);
}

/**
 * Probe único de PIDs Mode 22 (catálogo da marca + customs do usuário).
 * Best-effort: PIDs que não respondem ficam marcados `notAvailable=true` —
 * NUNCA mostramos valor inventado ou 0.
 */
export async function probeObdMode22(opts: {
  brand?: string | null;
  customs?: Array<{
    id: string;
    name: string;
    command: string;
    formula_expr: string;
    unit: string;
    range_min: number;
    range_max: number;
    source_note?: string | null;
  }>;
  includeCommunity?: boolean;
}): Promise<Mode22Reading[]> {
  if (!connection) return [];
  const conn = connection;
  const { getMode22EntriesForBrand, entryTier } = await import("@/lib/obd/mode22-catalog");
  const { compileFormula } = await import("@/lib/obd/formula-eval");
  const brandKey = (opts.brand ?? null) as Parameters<typeof getMode22EntriesForBrand>[0];
  const catalog = getMode22EntriesForBrand(brandKey, { includeCommunity: !!opts.includeCommunity });

  const out: Mode22Reading[] = [];
  // 1) catálogo da marca
  for (const e of catalog) {
    if (!connection || connection !== conn) return out;
    const r = await conn.readMode22(e.cmd, { header: e.header });
    let v: number | null = null;
    if (!r.notAvailable && r.bytes.length >= e.bytes) {
      v = e.parse(r.bytes);
      if (v != null && (v < e.range[0] || v > e.range[1])) v = null;
    }
    const ts = Date.now();
    out.push({
      origin: "catalog",
      key: `cat:${e.cmd}:${e.label}`,
      cmd: e.cmd,
      label: e.label,
      unit: e.unit,
      value: v,
      raw: r.raw,
      notAvailable: r.notAvailable || v == null,
      source: e.source,
      tier: entryTier(e),
      ts,
    });
    // Persistência: só grava SoH/SoC/temperaturas reais (não inventa nada).
    if (v != null && !r.notAvailable) queueTelemetry(e.cmd, v, ts);
    publishMode22([...out]);

  }
  // 2) PIDs customizados do usuário
  for (const c of opts.customs ?? []) {
    if (!connection || connection !== conn) return out;
    const compiled = compileFormula(c.formula_expr);
    const r = await conn.readMode22(c.command);
    let v: number | null = null;
    if (compiled.ok && !r.notAvailable && r.bytes.length > 0) {
      v = compiled.evaluate(r.bytes);
      if (v != null && (v < c.range_min || v > c.range_max)) v = null;
    }
    out.push({
      origin: "custom",
      key: `cus:${c.id}`,
      cmd: c.command,
      label: c.name,
      unit: c.unit,
      value: v,
      raw: r.raw,
      notAvailable: r.notAvailable || v == null,
      source: c.source_note ?? null,
      tier: null,
      ts: Date.now(),
    });
    publishMode22([...out]);
  }
  return out;
}



export type ConnectObdOptions =
  | { mode: "ble"; vehicleId?: number | null }
  | { mode: "serial"; vehicleId?: number | null }
  | { mode: "native-spp"; vehicleId?: number | null; address: string; deviceName?: string }
  | { mode: "native-ble"; vehicleId?: number | null; deviceId: string; deviceName?: string };

export async function connectObd(options: ConnectObdOptions) {
  const { mode, vehicleId } = options;
  if (connection) {
    currentVehicleId = vehicleId ?? currentVehicleId;
    publishStatus("connected");
    return { connection, initLog: "", vin: null as string | null, dtcs: [] as string[] };
  }
  if (status === "connecting") throw new Error("Conexão OBD já está em andamento.");

  manualDisconnect = false;
  currentVehicleId = vehicleId ?? null;
  liveSnapshot = { ts: Date.now(), vehicleId: currentVehicleId, pids: {} };
  publishStatus("connecting");

  let conn: Elm327Connection | null = null;
  try {
    if (mode === "ble") conn = await connectElm327();
    else if (mode === "serial") conn = await connectElm327Serial();
    else if (mode === "native-spp")
      conn = await connectElm327Native({ address: options.address, deviceName: options.deviceName });
    else
      conn = await connectElm327NativeBle({ deviceId: options.deviceId, deviceName: options.deviceName });
    connection = conn;
    conn.onDisconnect(() => {
      if (manualDisconnect || connection !== conn) return;
      stopPolling();
      void endObdLiveActivity();
      connection = null;
      liveSnapshot = { ts: Date.now(), vehicleId: currentVehicleId, pids: {} };
      writeStorage("volticar-obd-live", null);
      publishStatus("disconnected");
    });

    const initLog = await conn.init();
    publishStatus("connected");
    writeStorage("volticar-obd-autoconnect", "1");

    let vin: string | null = null;
    let dtcs: string[] = [];
    try { vin = await conn.readVin(); } catch { vin = null; }
    try { dtcs = await conn.readDtcs(); } catch { dtcs = []; }

    // Mode 09 — identificação estática (best-effort, não bloqueia conexão).
    let ecuName: string | null = null;
    let calId: string | null = null;
    let cvn: string | null = null;
    try { ecuName = await conn.readEcuName(); } catch { ecuName = null; }
    try { calId = await conn.readCalibrationId(); } catch { calId = null; }
    try { cvn = await conn.readCvn(); } catch { cvn = null; }
    publishIdentification({ vin, ecuName, calId, cvn });

    await runDiscovery(conn);
    if (currentVehicleId) {
      void ensureTelemetrySession(currentVehicleId, vin, null);
    }
    // Coleta best-effort dos modos estendidos (07/0A/0101/02). Não bloqueia
    // o polling principal — roda em background e atualiza via subscribe.
    void refreshObdExtendedDiagnostics();
    startPolling(conn);
    // Live Activity iOS — inicia a Dynamic Island quando o dongle conecta.
    void startObdLiveActivity({
      vehicleLabel: currentVehicleLabel || (vin ? `Veículo ${vin.slice(-6)}` : "Veículo"),
      deviceName: conn.deviceName || "OBD",
      status: "Conectado",
    });
    return { connection: conn, initLog, vin, dtcs };

  } catch (error) {
    stopPolling();
    try { await conn?.disconnect(); } catch { /* ignore */ }
    connection = null;
    liveSnapshot = { ts: Date.now(), vehicleId: currentVehicleId, pids: {} };
    writeStorage("volticar-obd-live", null);
    publishStatus("disconnected");
    throw error;
  }
}

export async function disconnectObd() {
  manualDisconnect = true;
  stopPolling();
  void endObdLiveActivity();
  const conn = connection;
  connection = null;
  liveSnapshot = { ts: Date.now(), vehicleId: currentVehicleId, pids: {} };
  writeStorage("volticar-obd-live", null);
  writeStorage("volticar-obd-autoconnect", "0");
  publishIdentification({ vin: null, ecuName: null, calId: null, cvn: null });
  vehicleIdent = null;
  publishExtendedDiagnostics(emptyExtendedDiagnostics());
  publishMode22([]);
  publishStatus("disconnected");

  try { await conn?.disconnect(); } finally { manualDisconnect = false; }
}

export async function clearObdDtcs() {
  if (!connection) throw new Error("Dongle OBD não conectado.");
  await connection.sendRaw("04");
  let cleared: string[] = [];
  try { cleared = await connection.readDtcs(); } catch { cleared = []; }
  // Mode 04 também limpa freeze frame e contadores pendentes.
  void refreshObdExtendedDiagnostics();
  return cleared;
}

// ─── Apagar DTCs com procedimento seguro (padrão scanners profissionais) ──
// Sequência: pré-leitura → Mode 04 → pausa de estabilização → releitura
// 03/07/0A. Toda etapa tem timeout próprio: nada pode travar a tela.
export type ClearDtcStep =
  | "checking"
  | "precheck"
  | "sending"
  | "verifying"
  | "done";

export type ClearDtcOutcome = {
  /** Códigos confirmados antes do comando. */
  before: string[];
  /** Códigos confirmados após a releitura real. */
  after: string[];
  /** Pendentes após a releitura. */
  pendingAfter: string[];
  /** Permanentes (Mode 0A) — a central só apaga após ciclos OK. */
  permanentAfter: string[];
  /** RPM lido antes de apagar (null = sem leitura). */
  rpmBefore: number | null;
  /** Resposta crua do ELM327 ao Mode 04. */
  rawResponse: string;
};

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Tempo esgotado: ${label}. O scanner não respondeu.`)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

const CLEAR_BAD_REPLY = /NO\s*DATA|UNABLE|ERROR|BUS\s*INIT|CAN\s*ERROR|STOPPED|\?/i;

/**
 * Apaga os códigos de falha (Mode 04) com verificação real.
 * Nunca envia nada além do Mode 04 padrão SAE J1979 — não há risco de
 * gravação em módulos: Mode 04 apenas limpa DTCs, freeze frame e monitores.
 */
export async function clearObdDtcsSafely(
  onStep?: (step: ClearDtcStep) => void,
): Promise<ClearDtcOutcome> {
  const conn = connection;
  if (!conn) throw new Error("Nenhum scanner conectado. Conecte o adaptador OBD e tente novamente.");

  onStep?.("checking");
  // Ping curto: confirma que a ECU está acordada (ignição ligada).
  let rpmBefore: number | null = null;
  try {
    const rpm = await withTimeout(conn.readPid("010C"), 5000, "verificar a ignição");
    rpmBefore = typeof rpm.value === "number" ? rpm.value : null;
  } catch {
    rpmBefore = null;
  }

  onStep?.("precheck");
  let before: string[] = [];
  try { before = await withTimeout(conn.readDtcs(), 8000, "ler os códigos atuais"); } catch { before = []; }

  onStep?.("sending");
  const rawResponse = await withTimeout(conn.sendRaw("04"), 10000, "enviar o comando de apagar");
  if (CLEAR_BAD_REPLY.test(rawResponse)) {
    throw new Error(
      "A central recusou o comando. Ligue a ignição (sem dar partida), mantenha o veículo parado e tente de novo.",
    );
  }

  // Estabilização: a ECU precisa de ~1,5 s após o Mode 04 antes de responder
  // leituras confiáveis — é o que os scanners de bancada fazem.
  await new Promise((r) => setTimeout(r, 1500));

  onStep?.("verifying");
  const ext = await withTimeout(refreshObdExtendedDiagnostics(), 20000, "reler a central");

  onStep?.("done");
  return {
    before,
    after: ext.confirmed,
    pendingAfter: ext.pending,
    permanentAfter: ext.permanent,
    rpmBefore,
    rawResponse,
  };
}

// ─── Auto-reconnect ─────────────────────────────────────────────────
// Tenta reconectar silenciosamente quando o app sobe, usando portas/dispositivos
// que o usuário já autorizou em sessões anteriores. Não abre prompt nativo.
// Sucesso = retorna o vehicleId associado; falha = retorna null.
let autoReconnectInFlight = false;

export async function attemptObdAutoReconnect(opts?: { vehicleId?: number | null }): Promise<number | null> {
  if (typeof window === "undefined") return null;
  if (connection || status === "connecting" || autoReconnectInFlight) return currentVehicleId;
  const enabled = (() => {
    try { return window.localStorage.getItem("volticar-obd-autoconnect") !== "0"; } catch { return true; }
  })();
  if (!enabled) return null;

  autoReconnectInFlight = true;
  manualDisconnect = false;
  const stored = (() => {
    try { return JSON.parse(window.localStorage.getItem("volticar-obd-device") || "null"); }
    catch { return null; }
  })() as { vehicleId?: number | null; transport?: Elm327Transport } | null;
  const vehicleId = opts?.vehicleId ?? stored?.vehicleId ?? null;
  const preferred = stored?.transport;
  currentVehicleId = vehicleId;
  publishStatus("connecting");

  let conn: Elm327Connection | null = null;
  try {
    // Ordem: tentar transporte preferido primeiro
    const tries: Array<() => Promise<Elm327Connection | null>> = preferred === "ble"
      ? [tryConnectElm327BleAuto, tryConnectElm327SerialAuto]
      : [tryConnectElm327SerialAuto, tryConnectElm327BleAuto];

    for (const tryFn of tries) {
      try { conn = await tryFn(); } catch { conn = null; }
      if (conn) break;
    }

    if (!conn) { publishStatus("disconnected"); return null; }

    connection = conn;
    conn.onDisconnect(() => {
      if (manualDisconnect || connection !== conn) return;
      stopPolling();
      void endObdLiveActivity();
      connection = null;
      liveSnapshot = { ts: Date.now(), vehicleId: currentVehicleId, pids: {} };
      writeStorage("volticar-obd-live", null);
      publishStatus("disconnected");
    });

    await conn.init();
    publishStatus("connected");
    writeStorage("volticar-obd-autoconnect", "1");
    await runDiscovery(conn);
    if (vehicleId) {
      void ensureTelemetrySession(vehicleId, null, null);
    }
    startPolling(conn);
    void startObdLiveActivity({
      vehicleLabel: currentVehicleLabel || "Veículo",
      deviceName: conn.deviceName || "OBD",
      status: "Reconectado",
    });
    return vehicleId;
  } catch {
    try { await conn?.disconnect(); } catch { /* ignore */ }
    connection = null;
    publishStatus("disconnected");
    return null;
  } finally {
    autoReconnectInFlight = false;
  }
}

// ─── Watchdog de reconexão agressiva ───────────────────────────────
// Enquanto desconectado (e o usuário NÃO desconectou manualmente), tenta
// reabrir o último ELM327 autorizado em ciclos com backoff. Também dispara
// uma tentativa imediata quando:
//   - a aba volta a ficar visível (visibilitychange);
//   - o navegador anuncia online (event "online").
// Usa apenas portas/dispositivos já autorizados — não abre prompt nativo.
let watcherTimer: number | null = null;
let watcherStarted = false;
let watcherAttempt = 0;
const RECONNECT_BACKOFF_MS = [4_000, 8_000, 15_000, 30_000, 60_000];

function scheduleWatcherTick(delayMs: number) {
  if (typeof window === "undefined") return;
  if (watcherTimer !== null) window.clearTimeout(watcherTimer);
  watcherTimer = window.setTimeout(runWatcherTick, delayMs);
}

async function runWatcherTick() {
  watcherTimer = null;
  if (typeof window === "undefined") return;
  if (manualDisconnect) return;                 // usuário desconectou de propósito
  if (connection || status !== "disconnected") {
    watcherAttempt = 0;                          // resetou: já conectado/conectando
    scheduleWatcherTick(RECONNECT_BACKOFF_MS[0]);
    return;
  }
  const enabled = (() => {
    try { return window.localStorage.getItem("volticar-obd-autoconnect") === "1"; }
    catch { return false; }
  })();
  if (!enabled) {
    scheduleWatcherTick(RECONNECT_BACKOFF_MS[RECONNECT_BACKOFF_MS.length - 1]);
    return;
  }
  try {
    await attemptObdAutoReconnect();
  } catch { /* silencioso */ }
  const idx = Math.min(watcherAttempt, RECONNECT_BACKOFF_MS.length - 1);
  const delay = RECONNECT_BACKOFF_MS[idx];
  watcherAttempt = connection ? 0 : watcherAttempt + 1;
  scheduleWatcherTick(delay);
}

/**
 * Liga o watchdog. Idempotente — pode ser chamado de múltiplos componentes.
 * Não dispara prompts; só tenta dispositivos já autorizados.
 */
export function startObdAutoReconnectWatcher() {
  if (typeof window === "undefined") return;
  if (watcherStarted) return;
  watcherStarted = true;

  const kick = () => {
    if (manualDisconnect) return;
    if (connection || status !== "disconnected") return;
    watcherAttempt = 0;
    scheduleWatcherTick(500);
  };

  window.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") kick();
  });
  window.addEventListener("online", kick);
  window.addEventListener("focus", kick);

  scheduleWatcherTick(2_000);
}
