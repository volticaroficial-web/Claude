/// <reference types="web-bluetooth" />
// ELM327 driver with TWO transports:
//   - Web Bluetooth (BLE 4.0+ dongles: Vgate iCar Pro BLE, OBDLink CX, etc.)
//   - Web Serial (Bluetooth Classic / SPP dongles paired on Windows = COM virtual,
//     or USB ELM327 cables). Works in Chrome/Edge on Windows/Mac/Linux and
//     Chrome on Android via USB-OTG.

const KNOWN_SERVICES: BluetoothServiceUUID[] = [
  0xfff0, 0xffe0, 0xfff1,
  "0000fff0-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
];

const KNOWN_CHARACTERISTICS: BluetoothCharacteristicUUID[] = [
  0xffe1, 0xfff1, 0xfff2,
  "0000ffe1-0000-1000-8000-00805f9b34fb",
  "0000fff1-0000-1000-8000-00805f9b34fb",
];

const encoder = new TextEncoder();

import { appendRawLog } from "@/lib/obd/raw-log";
import { PID_CATALOG } from "@/lib/obd/pid-catalog";
import { parseDtcBytes } from "@/lib/obd/dtc-catalog";
const decoder = new TextDecoder();

export type PidParsed = {
  cmd: string;
  raw: string;
  bytes: number[];
  value: number | null;
  unit: string;
  label: string;
};

export type ReadinessMonitor = {
  key: string;
  label: string;
  supported: boolean;
  /** true = monitor já completou seu auto-teste neste ciclo de condução. */
  complete: boolean;
};

export type ReadinessStatus = {
  milOn: boolean;
  dtcCount: number;
  compressionIgnition: boolean;
  monitors: ReadinessMonitor[];
};

export type FreezeFrameEntry = {
  pid: string;
  label: string;
  unit: string;
  value: number | null;
  raw: string;
};

export type FreezeFrame = {
  /** DTC que disparou a captura (Mode 02 PID 02). */
  triggerDtc: string | null;
  entries: FreezeFrameEntry[];
};

export type Elm327Transport = "ble" | "serial" | "native-spp" | "native-ble";

export type Elm327Connection = {
  deviceName: string;
  transport: Elm327Transport;
  init: () => Promise<string>;
  sendRaw: (cmd: string) => Promise<string>;
  readPid: (cmd: string) => Promise<PidParsed>;
  readVin: () => Promise<string | null>;
  readEcuName: () => Promise<string | null>;
  readCalibrationId: () => Promise<string | null>;
  readCvn: () => Promise<string | null>;
  readDtcs: () => Promise<string[]>;
  readPendingDtcs: () => Promise<string[]>;
  readPermanentDtcs: () => Promise<string[]>;
  readReadiness: () => Promise<ReadinessStatus | null>;
  readFreezeFrame: () => Promise<FreezeFrame | null>;
  /**
   * Mode 22 (UDS Read Data By Identifier). `cmd` deve começar com "22" seguido
   * de 4 hex (ex.: "220101"). `header` opcional troca AT SH para o módulo alvo
   * (ex.: "7E4" para BMS Hyundai/Kia). Retorna bytes do payload já sem o
   * prefixo `62 XX YY`. Sem parser embutido — quem chamou aplica a fórmula.
   */
  readMode22: (cmd: string, opts?: { header?: string | null; timeoutMs?: number }) => Promise<Mode22Reading>;
  discoverSupportedPids: () => Promise<Set<string>>;
  disconnect: () => Promise<void>;
  onDisconnect: (cb: () => void) => void;
};

export type Mode22Reading = {
  cmd: string;
  raw: string;
  /** Bytes após o prefixo 62 XX YY (payload puro). */
  bytes: number[];
  /** True quando a ECU respondeu com erro UDS (7F 22 ..) ou NO DATA. */
  notAvailable: boolean;
};




// SUPPORTED_PIDS é derivado do catálogo canônico (`pid-catalog.ts`) — NÃO
// duplicar fórmulas aqui. Esta exportação existe apenas por compatibilidade
// com chamadores legados (label/unit/parse). Novos códigos devem importar
// `PID_CATALOG` ou `getPidEntry` diretamente.
export const SUPPORTED_PIDS: Record<string, { label: string; unit: string; parse: (b: number[]) => number | null }> =
  Object.fromEntries(
    Object.values(PID_CATALOG).map((e) => [e.pid, { label: e.label, unit: e.unit, parse: e.parse }]),
  );


function isBleAvailable(): boolean {
  return typeof navigator !== "undefined" && !!(navigator as Navigator & { bluetooth?: unknown }).bluetooth;
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== "undefined" && "serial" in navigator;
}

export function isWebBluetoothSupported(): boolean {
  return isBleAvailable();
}

function parseHexBytes(raw: string): number[] {
  return raw
    .replace(/[\r\n>]/g, " ")
    .trim()
    .split(/\s+/)
    .filter((t) => /^[0-9A-Fa-f]{2}$/.test(t))
    .map((t) => parseInt(t, 16));
}

function payloadBytes(raw: string, mode: string, pid?: string): number[] {
  const bytes = parseHexBytes(raw);
  const replyMode = (parseInt(mode, 16) + 0x40).toString(16).toUpperCase().padStart(2, "0");
  for (let i = 0; i < bytes.length - 1; i++) {
    const m = bytes[i].toString(16).toUpperCase().padStart(2, "0");
    if (m !== replyMode) continue;
    if (pid) {
      const p = bytes[i + 1].toString(16).toUpperCase().padStart(2, "0");
      if (p !== pid.toUpperCase()) continue;
      return bytes.slice(i + 2);
    }
    return bytes.slice(i + 1);
  }
  return bytes;
}

// Shared command/response state-machine. Caller provides a write(data) function
// and pushes incoming bytes via feed(chunk). It resolves when ">" prompt arrives.
type Pending = { resolve: (s: string) => void; reject: (e: Error) => void; timer: number };

function createElm327Core(opts: {
  deviceName: string;
  transport: Elm327Transport;
  write: (data: Uint8Array) => Promise<void>;
  disconnect: () => Promise<void>;
  onDisconnect: (cb: () => void) => void;
}): Elm327Connection & { feed: (chunk: Uint8Array) => void } {
  let buffer = "";
  let pending: Pending | null = null;

  function feed(chunk: Uint8Array) {
    buffer += decoder.decode(chunk);
    if (buffer.includes(">")) {
      const resp = buffer;
      buffer = "";
      if (pending) {
        window.clearTimeout(pending.timer);
        const p = pending;
        pending = null;
        p.resolve(resp);
      }
    }
  }

  async function sendRaw(cmd: string, timeoutMs = 4000): Promise<string> {
    if (pending) throw new Error("ELM327 ocupado.");
    const data = encoder.encode(cmd.endsWith("\r") ? cmd : cmd + "\r");
    const txTs = Date.now();
    appendRawLog({ dir: "tx", cmd, payload: cmd, ts: txTs });
    const promise = new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        pending = null;
        appendRawLog({ dir: "error", cmd, payload: "TIMEOUT", latencyMs: Date.now() - txTs });
        reject(new Error("Timeout aguardando resposta do dongle."));
      }, timeoutMs);
      pending = { resolve, reject, timer };
    });
    try {
      await opts.write(data);
    } catch (e) {
      const p = pending as Pending | null;
      if (p) window.clearTimeout(p.timer);
      pending = null;
      appendRawLog({ dir: "error", cmd, payload: `WRITE_FAIL ${(e as Error)?.message ?? ""}`.trim(), latencyMs: Date.now() - txTs });
      throw e;
    }

    return promise.then((resp) => {
      appendRawLog({
        dir: "rx",
        cmd,
        payload: resp.replace(/[\r\n>]+/g, " ").trim(),
        latencyMs: Date.now() - txTs,
      });
      return resp;
    });
  }

  async function init(): Promise<string> {
    const lines: string[] = [];
    lines.push(await sendRaw("ATZ", 6000));
    await new Promise((r) => setTimeout(r, 400));
    lines.push(await sendRaw("ATE0"));
    lines.push(await sendRaw("ATL0"));
    lines.push(await sendRaw("ATH0"));
    lines.push(await sendRaw("ATS1"));
    lines.push(await sendRaw("ATSP0"));
    lines.push(await sendRaw("0100", 6000));
    return lines.join("\n").trim();
  }

  async function readPid(cmd: string): Promise<PidParsed> {
    const raw = await sendRaw(cmd);
    const mode = cmd.slice(0, 2);
    const pid = cmd.slice(2, 4);
    const bytes = payloadBytes(raw, mode, pid);
    const meta = SUPPORTED_PIDS[cmd.toUpperCase()];
    const value = meta ? meta.parse(bytes) : null;
    return {
      cmd,
      raw: raw.replace(/[\r\n>]+/g, " ").trim(),
      bytes,
      value,
      unit: meta?.unit ?? "",
      label: meta?.label ?? cmd,
    };
  }

  async function readVin(): Promise<string | null> {
    const raw = await sendRaw("0902", 6000);
    const bytes = payloadBytes(raw, "09", "02");
    const ascii = bytes.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : "")).join("");
    const cleaned = ascii.replace(/[^A-HJ-NPR-Z0-9]/gi, "");
    return cleaned.length >= 11 ? cleaned.slice(-17).toUpperCase() : null;
  }

  // Mode 09 helpers — identificação estática do veículo (SAE J1979).
  // 090A = ECU Name (ASCII, ex.: "ECM-EngineControl"), 0904 = Calibration ID
  // (ASCII), 0906 = CVN (Calibration Verification Number — 4 bytes hex por CAL ID).
  async function readAsciiMode09(pid: string): Promise<string | null> {
    try {
      const raw = await sendRaw(`09${pid}`, 6000);
      const bytes = payloadBytes(raw, "09", pid);
      // Pula contador de mensagens (1º byte costuma ser nº de itens) e mantém ASCII printável.
      const ascii = bytes
        .map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : ""))
        .join("")
        .replace(/\0+/g, "")
        .trim();
      return ascii.length >= 2 ? ascii : null;
    } catch {
      return null;
    }
  }

  async function readEcuName(): Promise<string | null> {
    return readAsciiMode09("0A");
  }

  async function readCalibrationId(): Promise<string | null> {
    return readAsciiMode09("04");
  }

  async function readCvn(): Promise<string | null> {
    try {
      const raw = await sendRaw("0906", 6000);
      const bytes = payloadBytes(raw, "09", "06");
      // Primeiro byte é contador de itens; cada CVN ocupa 4 bytes.
      const data = bytes.length > 1 ? bytes.slice(1) : bytes;
      if (data.length < 4) return null;
      const groups: string[] = [];
      for (let i = 0; i + 3 < data.length; i += 4) {
        groups.push(data.slice(i, i + 4).map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join(""));
      }
      return groups.length ? groups.join(" ") : null;
    } catch {
      return null;
    }
  }


  async function readDtcs(): Promise<string[]> {
    const raw = await sendRaw("03", 6000);
    const bytes = payloadBytes(raw, "03");
    return parseDtcBytes(bytes);
  }

  // Mode 07 — DTCs pendentes: falhas detectadas no ciclo atual mas ainda não
  // confirmadas (não acendem MIL). Mesmo formato de payload do Mode 03.
  async function readPendingDtcs(): Promise<string[]> {
    try {
      const raw = await sendRaw("07", 6000);
      const bytes = payloadBytes(raw, "07");
      return parseDtcBytes(bytes);
    } catch {
      return [];
    }
  }

  // Mode 0A — DTCs permanentes: códigos que SÓ a ECU apaga após N ciclos de
  // verificação bem-sucedidos. Scanner não consegue limpar. Mesmo formato.
  async function readPermanentDtcs(): Promise<string[]> {
    try {
      const raw = await sendRaw("0A", 6000);
      const bytes = payloadBytes(raw, "0A");
      return parseDtcBytes(bytes);
    } catch {
      return [];
    }
  }

  // Mode 01 PID 01 — Status dos monitores de prontidão (readiness).
  // Layout SAE J1979: 4 bytes A B C D.
  //   A: bit 7 = MIL on, bits 0-6 = nº de DTCs confirmados.
  //   B: monitores comuns (misfire/fuel/components) — bits 0-2 supported,
  //      bits 4-6 status (0 = complete). Bit 3 = compression ignition (Diesel).
  //   C: monitores específicos suportados (catalisador, EVAP, EGR, etc.).
  //   D: status dos mesmos monitores (0 = complete, 1 = not complete).
  async function readReadiness(): Promise<ReadinessStatus | null> {
    try {
      const raw = await sendRaw("0101", 4000);
      const bytes = payloadBytes(raw, "01", "01");
      if (bytes.length < 4) return null;
      const [A, B, C, D] = bytes;
      const milOn = (A & 0x80) !== 0;
      const dtcCount = A & 0x7f;
      const compressionIgnition = (B & 0x08) !== 0;

      const monitors: ReadinessMonitor[] = [];
      // Comuns a todos os ciclos (Byte B)
      const commonDefs = [
        { key: "misfire",    label: "Falha de combustão (misfire)", bit: 0 },
        { key: "fuel",       label: "Sistema de combustível",        bit: 1 },
        { key: "components", label: "Componentes abrangentes",       bit: 2 },
      ];
      for (const d of commonDefs) {
        const supported = (B & (1 << d.bit)) !== 0;
        const incomplete = (B & (1 << (d.bit + 4))) !== 0;
        monitors.push({ key: d.key, label: d.label, supported, complete: supported && !incomplete });
      }

      // Específicos por tipo de motor (Bytes C/D)
      const sparkDefs = [
        { key: "catalyst",      label: "Catalisador",                bit: 0 },
        { key: "heated_cat",    label: "Catalisador aquecido",       bit: 1 },
        { key: "evap",          label: "Sistema EVAP",               bit: 2 },
        { key: "secondary_air", label: "Ar secundário",              bit: 3 },
        { key: "ac_refrig",     label: "Refrigerante A/C",           bit: 4 },
        { key: "o2_sensor",     label: "Sensor de O₂",               bit: 5 },
        { key: "o2_heater",     label: "Aquecedor do sensor O₂",     bit: 6 },
        { key: "egr",           label: "Sistema EGR",                bit: 7 },
      ];
      const dieselDefs = [
        { key: "nmhc_cat",      label: "Catalisador NMHC",           bit: 0 },
        { key: "nox_treatment", label: "Tratamento NOx/SCR",         bit: 1 },
        { key: "boost",         label: "Pressão de turbo",           bit: 3 },
        { key: "egs",           label: "Sensor de gás de escape",    bit: 5 },
        { key: "pm_filter",     label: "Filtro de particulado (DPF)", bit: 6 },
        { key: "egr_vvt",       label: "EGR / VVT",                  bit: 7 },
      ];
      const defs = compressionIgnition ? dieselDefs : sparkDefs;
      for (const d of defs) {
        const supported = (C & (1 << d.bit)) !== 0;
        const incomplete = (D & (1 << d.bit)) !== 0;
        monitors.push({ key: d.key, label: d.label, supported, complete: supported && !incomplete });
      }

      return { milOn, dtcCount, compressionIgnition, monitors };
    } catch {
      return null;
    }
  }

  // Mode 02 — Freeze Frame: snapshot dos sensores no instante em que o DTC
  // congelado foi gravado. Cada comando é "02XX 00" (XX = PID, 00 = frame nº).
  // PID 02 do Mode 02 retorna o DTC que disparou a captura.
  async function readFreezeFrame(): Promise<FreezeFrame | null> {
    // PIDs canônicos do freeze frame — só lemos os mais úteis para diagnóstico.
    const FRAME_PIDS = ["04", "05", "06", "07", "0B", "0C", "0D", "0E", "0F", "10", "11", "1F", "21", "2F", "33"];
    let triggerDtc: string | null = null;
    try {
      const raw = await sendRaw("0202 00", 4000);
      const bytes = payloadBytes(raw, "02", "02");
      // 2 bytes (sem contar o byte de frame number que algumas ECUs incluem).
      const data = bytes.length >= 3 ? bytes.slice(1, 3) : bytes.slice(0, 2);
      if (data.length === 2 && (data[0] !== 0 || data[1] !== 0)) {
        const codes = parseDtcBytes(data);
        triggerDtc = codes[0] ?? null;
      }
    } catch { /* sem freeze frame ativo */ }

    if (!triggerDtc) return null;

    const entries: FreezeFrameEntry[] = [];
    for (const pid of FRAME_PIDS) {
      try {
        const raw = await sendRaw(`02${pid} 00`, 3000);
        const all = payloadBytes(raw, "02", pid);
        // Remove byte de frame number (geralmente 1º depois do PID).
        const data = all.length > 0 ? all.slice(1) : all;
        const meta = SUPPORTED_PIDS[`01${pid}`.toUpperCase()];
        if (!meta) continue;
        const value = meta.parse(data);
        if (value == null || !Number.isFinite(value)) continue;
        entries.push({
          pid: `01${pid}`,
          label: meta.label,
          unit: meta.unit,
          value,
          raw: raw.replace(/[\r\n>]+/g, " ").trim(),
        });
      } catch { /* PID ausente neste frame */ }
    }
    return { triggerDtc, entries };
  }




  // PID Discovery — SAE J1979: cada comando 01XX (XX = 00, 20, 40, 60, 80, A0, C0, E0)
  // retorna um bitmask de 32 bits indicando quais dos 32 PIDs seguintes a ECU
  // suporta. Encadeia automaticamente: só consulta o próximo bloco se o bit
  // "próximo grupo suportado" (LSB do último byte) estiver ligado.
  async function discoverSupportedPids(): Promise<Set<string>> {
    const supported = new Set<string>();
    const blocks = ["00", "20", "40", "60", "80", "A0", "C0", "E0"];
    for (const block of blocks) {
      const cmd = `01${block}`;
      let bytes: number[];
      try {
        const raw = await sendRaw(cmd, 4000);
        bytes = payloadBytes(raw, "01", block);
      } catch {
        break;
      }
      if (bytes.length < 4) break;
      const base = parseInt(block, 16);
      for (let byteIdx = 0; byteIdx < 4; byteIdx++) {
        const byte = bytes[byteIdx] ?? 0;
        for (let bit = 0; bit < 8; bit++) {
          if ((byte & (0x80 >> bit)) !== 0) {
            const pidNum = base + byteIdx * 8 + bit + 1;
            const code = `01${pidNum.toString(16).toUpperCase().padStart(2, "0")}`;
            supported.add(code);
          }
        }
      }
      // Bit menos significativo do último byte indica se o próximo bloco é suportado.
      const hasNext = ((bytes[3] ?? 0) & 0x01) !== 0;
      if (!hasNext) break;
    }
    return supported;
  }

  // ─── Mode 22 (UDS Read Data By Identifier) ─────────────────────────────
  // Resposta padrão: "62 XX YY <data...>". Para alguns ECUs proprietários é
  // necessário trocar o header CAN (AT SH ####) antes da request e voltar
  // para o broadcast 7DF depois — fazemos isso transparente aqui.
  async function readMode22(
    cmd: string,
    opts?: { header?: string | null; timeoutMs?: number },
  ): Promise<Mode22Reading> {
    const upper = cmd.trim().toUpperCase().replace(/\s+/g, "");
    const headerSet = opts?.header ? opts.header.toUpperCase() : null;
    if (headerSet) {
      try { await sendRaw(`ATSH${headerSet}`, 2000); } catch { /* ignore */ }
    }
    let raw = "";
    let notAvailable = false;
    let bytes: number[] = [];
    try {
      raw = await sendRaw(upper, opts?.timeoutMs ?? 4000);
      const cleaned = raw.replace(/[\r\n>]+/g, " ").trim().toUpperCase();
      if (/NO DATA|UNABLE|ERROR|STOPPED|CAN ERROR/.test(cleaned)) {
        notAvailable = true;
      } else {
        const allBytes = parseHexBytes(raw);
        // Procura a sequência 62 XX YY casando com o request (22 XX YY).
        const did1 = parseInt(upper.slice(2, 4), 16);
        const did2 = parseInt(upper.slice(4, 6), 16);
        let idx = -1;
        for (let i = 0; i < allBytes.length - 2; i++) {
          if (allBytes[i] === 0x62 && allBytes[i + 1] === did1 && allBytes[i + 2] === did2) {
            idx = i; break;
          }
        }
        if (idx >= 0) {
          bytes = allBytes.slice(idx + 3);
        } else {
          // Resposta negativa UDS: 7F 22 NRC
          const negIdx = allBytes.findIndex((b, i) => b === 0x7f && allBytes[i + 1] === 0x22);
          if (negIdx >= 0) notAvailable = true;
          else bytes = [];
        }
      }
    } catch {
      notAvailable = true;
    } finally {
      if (headerSet) {
        // Volta para broadcast — ECUs padrão SAE J1979 (0100..) usam 7DF.
        try { await sendRaw("ATSH7DF", 2000); } catch { /* ignore */ }
      }
    }
    return { cmd: upper, raw: raw.replace(/[\r\n>]+/g, " ").trim(), bytes, notAvailable };
  }



  return {
    deviceName: opts.deviceName,
    transport: opts.transport,
    init,
    sendRaw,
    readPid,
    readVin,
    readEcuName,
    readCalibrationId,
    readCvn,
    readDtcs,
    readPendingDtcs,
    readPermanentDtcs,
    readReadiness,
    readFreezeFrame,
    readMode22,
    discoverSupportedPids,
    disconnect: opts.disconnect,
    onDisconnect: opts.onDisconnect,
    feed,
  };
}

// ===================== Web Bluetooth (BLE) =====================
export async function connectElm327(): Promise<Elm327Connection> {
  if (!isBleAvailable()) {
    throw new Error("Bluetooth Web não disponível neste navegador. Use Chrome no Android ou Desktop.");
  }
  const bt = (navigator as Navigator & { bluetooth: Bluetooth }).bluetooth;

  const device = await bt.requestDevice({
    acceptAllDevices: true,
    optionalServices: KNOWN_SERVICES,
  });

  const server = await device.gatt!.connect();

  let writeChar: BluetoothRemoteGATTCharacteristic | null = null;
  let notifyChar: BluetoothRemoteGATTCharacteristic | null = null;
  for (const svcUuid of KNOWN_SERVICES) {
    try {
      const svc = await server.getPrimaryService(svcUuid);
      for (const chUuid of KNOWN_CHARACTERISTICS) {
        try {
          const ch = await svc.getCharacteristic(chUuid);
          if (ch.properties.notify || ch.properties.indicate) notifyChar = ch;
          if (ch.properties.write || ch.properties.writeWithoutResponse) writeChar = ch;
          if (writeChar && notifyChar) break;
        } catch { /* try next */ }
      }
      if (writeChar && notifyChar) break;
    } catch { /* try next */ }
  }
  if (!writeChar || !notifyChar) {
    await device.gatt?.disconnect();
    throw new Error("Característica BLE compatível não encontrada neste dongle.");
  }

  await notifyChar.startNotifications();

  const core = createElm327Core({
    deviceName: device.name ?? "Dongle OBD2 (BLE)",
    transport: "ble",
    write: async (data) => {
      const buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
      if (writeChar!.properties.writeWithoutResponse) {
        await writeChar!.writeValueWithoutResponse(buf);
      } else {
        await writeChar!.writeValue(buf);
      }
    },

    disconnect: async () => {
      try { await notifyChar!.stopNotifications(); } catch { /* ignore */ }
      try { device.gatt?.disconnect(); } catch { /* ignore */ }
    },
    onDisconnect: (cb) => device.addEventListener("gattserverdisconnected", cb),
  });

  notifyChar.addEventListener("characteristicvaluechanged", (ev) => {
    const target = ev.target as BluetoothRemoteGATTCharacteristic;
    const value = target.value;
    if (!value) return;
    core.feed(new Uint8Array(value.buffer as ArrayBuffer));
  });

  return core;
}

// ===================== Web Serial =====================
// Works with Bluetooth Classic ELM327 v1.5 paired on Windows (appears as COM
// virtual port) and with USB ELM327 cables. Chrome/Edge on Windows/Mac/Linux,
// Chrome on Android via USB-OTG.
export async function connectElm327Serial(): Promise<Elm327Connection> {
  if (!isWebSerialSupported()) {
    throw new Error("Web Serial não disponível. Use Chrome ou Edge no Desktop (Windows/Mac/Linux) ou Android com USB-OTG.");
  }
  const nav = navigator as Navigator & { serial: { requestPort: (opts?: unknown) => Promise<SerialPort> } };
  const port = await nav.serial.requestPort();
  return openSerialPort(port);
}

// Tenta reconectar silenciosamente em uma porta já autorizada anteriormente
// pelo usuário (Web Serial / USB-OTG). Não dispara prompt — retorna null se
// nada estiver disponível.
export async function tryConnectElm327SerialAuto(): Promise<Elm327Connection | null> {
  if (!isWebSerialSupported()) return null;
  const nav = navigator as Navigator & { serial?: { getPorts?: () => Promise<SerialPort[]> } };
  try {
    const ports = (await nav.serial?.getPorts?.()) ?? [];
    for (const port of ports) {
      try { return await openSerialPort(port); } catch { /* tenta a próxima */ }
    }
  } catch { /* sem permissão / não suportado */ }
  return null;
}

// Tenta reconectar a um dongle BLE já pareado. Requer suporte a
// navigator.bluetooth.getDevices() (Chrome/Edge desktop e Android recentes).
export async function tryConnectElm327BleAuto(): Promise<Elm327Connection | null> {
  if (!isBleAvailable()) return null;
  const bt = (navigator as Navigator & { bluetooth: Bluetooth & { getDevices?: () => Promise<BluetoothDevice[]> } }).bluetooth;
  if (typeof bt.getDevices !== "function") return null;
  try {
    const devices = await bt.getDevices();
    for (const device of devices) {
      try {
        const server = await device.gatt!.connect();
        const conn = await bindBleDevice(device, server);
        if (conn) return conn;
      } catch { /* tenta o próximo */ }
    }
  } catch { /* ignore */ }
  return null;
}

async function bindBleDevice(device: BluetoothDevice, server: BluetoothRemoteGATTServer): Promise<Elm327Connection | null> {
  let writeChar: BluetoothRemoteGATTCharacteristic | null = null;
  let notifyChar: BluetoothRemoteGATTCharacteristic | null = null;
  for (const svcUuid of KNOWN_SERVICES) {
    try {
      const svc = await server.getPrimaryService(svcUuid);
      for (const chUuid of KNOWN_CHARACTERISTICS) {
        try {
          const ch = await svc.getCharacteristic(chUuid);
          if (ch.properties.notify || ch.properties.indicate) notifyChar = ch;
          if (ch.properties.write || ch.properties.writeWithoutResponse) writeChar = ch;
          if (writeChar && notifyChar) break;
        } catch { /* try next */ }
      }
      if (writeChar && notifyChar) break;
    } catch { /* try next */ }
  }
  if (!writeChar || !notifyChar) { try { device.gatt?.disconnect(); } catch { /* ignore */ } return null; }
  await notifyChar.startNotifications();
  const core = createElm327Core({
    deviceName: device.name ?? "Dongle OBD2 (BLE)",
    transport: "ble",
    write: async (data) => {
      const buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
      if (writeChar!.properties.writeWithoutResponse) await writeChar!.writeValueWithoutResponse(buf);
      else await writeChar!.writeValue(buf);
    },
    disconnect: async () => {
      try { await notifyChar!.stopNotifications(); } catch { /* ignore */ }
      try { device.gatt?.disconnect(); } catch { /* ignore */ }
    },
    onDisconnect: (cb) => device.addEventListener("gattserverdisconnected", cb),
  });
  notifyChar.addEventListener("characteristicvaluechanged", (ev) => {
    const target = ev.target as BluetoothRemoteGATTCharacteristic;
    const value = target.value;
    if (!value) return;
    core.feed(new Uint8Array(value.buffer as ArrayBuffer));
  });
  return core;
}

async function openSerialPort(port: SerialPort): Promise<Elm327Connection> {
  await port.open({ baudRate: 38400 });
  const writer = port.writable!.getWriter();
  const reader = port.readable!.getReader();
  let closed = false;
  const disconnectListeners: Array<() => void> = [];
  const core = createElm327Core({
    deviceName: "ELM327 (Serial)",
    transport: "serial",
    write: async (data) => { await writer.write(data); },
    disconnect: async () => {
      closed = true;
      try { writer.releaseLock(); } catch { /* ignore */ }
      try { await reader.cancel(); } catch { /* ignore */ }
      try { reader.releaseLock(); } catch { /* ignore */ }
      try { await port.close(); } catch { /* ignore */ }
    },
    onDisconnect: (cb) => { disconnectListeners.push(cb); },
  });
  (async () => {
    try {
      while (!closed) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) core.feed(value);
      }
    } catch { /* swallow */ }
    finally { disconnectListeners.forEach((cb) => { try { cb(); } catch { /* ignore */ } }); }
  })();
  return core;
}

// Minimal Web Serial types (avoid pulling @types/w3c-web-serial).
interface SerialPort {
  open(opts: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

// ===================== Native Bluetooth Serial (SPP) =====================
// Capacitor plugin path — usado SOMENTE dentro do app nativo (Android).
// Suporta dongles ELM327 v1.5 "placa dupla" PIC18F25K80 (Bluetooth Clássico,
// SPP UUID 00001101-0000-1000-8000-00805F9B34FB) que o Web Bluetooth não
// alcança. Import dinâmico para não quebrar SSR/web build se o plugin
// nativo não estiver disponível no runtime.
export async function connectElm327Native(opts: { address: string; deviceName?: string }): Promise<Elm327Connection> {
  const { BluetoothSerial } = await import("@e-is/capacitor-bluetooth-serial");

  // NÃO chamamos enable() proativamente. Em Android 12+, isEnabled() pode
  // retornar false quando a permissão BLUETOOTH_CONNECT ainda não foi concedida
  // ao processo, e isso disparava o diálogo do sistema "ativar Bluetooth" mesmo
  // com o BT já ligado. Tentamos conectar direto; se o BT estiver de fato
  // desligado, o connect falha com erro real e a UI mostra a mensagem.


  await BluetoothSerial.connect({ address: opts.address });

  // Notificações chegam quebradas em pedaços pequenos. O delimitador ">"
  // marca o fim do prompt do ELM327; o core já tolera múltiplos chunks,
  // então usamos um delimitador agressivo ("\n") só pra forçar entrega
  // rápida; o reagrupamento por ">" é feito em createElm327Core.feed().
  await BluetoothSerial.startNotifications({ address: opts.address, delimiter: "" });

  const enc = new TextEncoder();

  const core = createElm327Core({
    deviceName: opts.deviceName ?? "ELM327 (SPP)",
    transport: "native-spp",
    write: async (data) => {
      // O plugin aceita string. Como ELM327 só usa ASCII (comandos + hex),
      // podemos decodificar com segurança.
      const value = new TextDecoder("utf-8").decode(data);
      await BluetoothSerial.write({ address: opts.address, value });
    },
    disconnect: async () => {
      try { await BluetoothSerial.stopNotifications({ address: opts.address }); } catch { /* ignore */ }
      try { await BluetoothSerial.disconnect({ address: opts.address }); } catch { /* ignore */ }
    },
    onDisconnect: (cb) => {
      // Polling leve do estado de conexão — o plugin v6 não emite evento
      // de queda. Verifica a cada 4s; quando cair, dispara o callback uma vez.
      let stopped = false;
      const iv = setInterval(async () => {
        if (stopped) return;
        try {
          const { connected } = await BluetoothSerial.isConnected({ address: opts.address });
          if (!connected) {
            stopped = true;
            clearInterval(iv);
            try { cb(); } catch { /* ignore */ }
          }
        } catch {
          stopped = true;
          clearInterval(iv);
          try { cb(); } catch { /* ignore */ }
        }
      }, 4000);
    },
  });

  // Liga o listener de bytes vindos do dongle.
  await BluetoothSerial.addListener("onRead", (result) => {
    if (!result?.value) return;
    core.feed(enc.encode(result.value));
  });

  return core;
}

// Lista dispositivos pareados que respondem ao scan (no Android, isso inclui
// pareados já conhecidos pelo sistema). Não filtra por nome — quem chamou
// decide. Lança erro com mensagem PT-BR se BT estiver desabilitado.
export async function scanNativeBluetoothDevices(): Promise<{ name: string; address: string }[]> {
  const { BluetoothSerial } = await import("@e-is/capacitor-bluetooth-serial");
  // Vai direto para scan(). Não chamamos enable() — em Android 12+, isEnabled()
  // pode retornar false por falta da permissão BLUETOOTH_CONNECT, e isso
  // disparava o diálogo do sistema mesmo com BT ligado. Se o BT realmente
  // estiver desligado, scan() falha e a mensagem PT-BR é exibida.
  try {
    const { devices } = await BluetoothSerial.scan();
    return (devices ?? []).map((d) => ({ name: d.name ?? "(sem nome)", address: d.address }));
  } catch (e) {
    // Só aí confirmamos o estado e oferecemos ativar.
    let enabled = true;
    try { enabled = (await BluetoothSerial.isEnabled()).enabled; } catch { /* ignore */ }
    if (!enabled) {
      throw new Error("Bluetooth está desligado. Ative o Bluetooth do celular e tente novamente.");
    }
    throw new Error(e instanceof Error ? e.message : "Falha ao escanear dispositivos Bluetooth.");
  }
}

// ===================== Native BLE (iOS + Android via BleClient) =====================
// @capacitor-community/bluetooth-le — funciona em iOS (Web Bluetooth não existe
// em iOS) e Android (BLE 4.0+). Suporta os 3 perfis reais de dongle ELM327 BLE:
//   - HM-10 / clones (Vgate iCar Pro BLE, Veepeak Mini, vLinker MC+, Konnwei):
//       service FFE0, characteristic FFE1 (write + notify na mesma char).
//   - Perfil Vgate/OBDLink alternativo: FFF0 com FFF1 (notify) + FFF2 (write).
//   - Nordic UART (algumas builds Carista/OBDLink CX):
//       6E400001-... com TX (write) 6E400002 e RX (notify) 6E400003.
//
// Detectamos o perfil sondando na ordem — sem chute — e reportamos erro real
// se nenhum casa. Nada de fallback silencioso.

const NATIVE_BLE_PROFILES: Array<{
  service: string;
  writeChar: string;
  notifyChar: string;
  label: string;
}> = [
  {
    // HM-10 / clone: write+notify na mesma char.
    service: "0000ffe0-0000-1000-8000-00805f9b34fb",
    writeChar: "0000ffe1-0000-1000-8000-00805f9b34fb",
    notifyChar: "0000ffe1-0000-1000-8000-00805f9b34fb",
    label: "HM-10 (FFE0/FFE1)",
  },
  {
    // Vgate/OBDLink split: FFF1 notify, FFF2 write.
    service: "0000fff0-0000-1000-8000-00805f9b34fb",
    writeChar: "0000fff2-0000-1000-8000-00805f9b34fb",
    notifyChar: "0000fff1-0000-1000-8000-00805f9b34fb",
    label: "FFF0 split (FFF1/FFF2)",
  },
  {
    // Nordic UART.
    service: "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
    writeChar: "6e400002-b5a3-f393-e0a9-e50e24dcca9e",
    notifyChar: "6e400003-b5a3-f393-e0a9-e50e24dcca9e",
    label: "Nordic UART",
  },
];

const NATIVE_BLE_SERVICES = NATIVE_BLE_PROFILES.map((p) => p.service);

/** Nome amigável do último perfil detectado; útil para debug/UI. */
let lastNativeBleProfileLabel: string | null = null;
export function getLastNativeBleProfile(): string | null {
  return lastNativeBleProfileLabel;
}

/**
 * Escaneia dongles ELM327 BLE em volta. Filtra pelos 3 serviços conhecidos
 * para não poluir a lista com fones, smartwatches, etc. Devolve { deviceId, name }
 * — no iOS o deviceId é um UUID opaco do CoreBluetooth (não é MAC), no Android
 * é o MAC address. Não persiste — cada scan retorna a lista atual do rádio.
 */
export async function scanNativeBleDevices(
  onProgress?: (found: number) => void,
  timeoutMs = 6000,
): Promise<{ deviceId: string; name: string }[]> {
  const { BleClient } = await import("@capacitor-community/bluetooth-le");
  try {
    await BleClient.initialize({ androidNeverForLocation: true });
  } catch (e) {
    throw new Error(
      e instanceof Error
        ? `Falha ao inicializar Bluetooth: ${e.message}`
        : "Falha ao inicializar Bluetooth.",
    );
  }

  const isEnabled = await BleClient.isEnabled().catch(() => false);
  if (!isEnabled) {
    throw new Error("Bluetooth está desligado. Ative o Bluetooth do celular e tente novamente.");
  }

  const seen = new Map<string, { deviceId: string; name: string }>();

  try {
    await BleClient.requestLEScan(
      { services: NATIVE_BLE_SERVICES, allowDuplicates: false },
      (result) => {
        const id = result.device.deviceId;
        if (!id || seen.has(id)) return;
        seen.set(id, {
          deviceId: id,
          name: result.device.name || result.localName || "(sem nome)",
        });
        try { onProgress?.(seen.size); } catch { /* ignore */ }
      },
    );
    await new Promise((r) => setTimeout(r, timeoutMs));
  } finally {
    try { await BleClient.stopLEScan(); } catch { /* ignore */ }
  }

  return Array.from(seen.values());
}

/**
 * Conecta a um ELM327 BLE já descoberto via `scanNativeBleDevices`.
 * Sonda os 3 perfis conhecidos e falha explicitamente se nenhum estiver
 * presente — sem mascarar dongles não suportados como se estivessem "conectados".
 */
export async function connectElm327NativeBle(opts: {
  deviceId: string;
  deviceName?: string;
}): Promise<Elm327Connection> {
  const { BleClient } = await import("@capacitor-community/bluetooth-le");
  await BleClient.initialize({ androidNeverForLocation: true });

  const disconnectHandlers: Array<() => void> = [];

  // iOS-específico: o CoreBluetooth invalida o peripheral do cache poucos
  // segundos após `stopLEScan`. Se o app conectar com um deviceId "frio",
  // o iOS espera o dongle anunciar de novo e estoura o timeout. A cura
  // conhecida é fazer um scan curto direcionado ao próprio deviceId antes
  // do connect, o que reaquece a cache de peripheral.
  async function warmPeripheralCache(ms: number): Promise<boolean> {
    let found = false;
    try {
      await BleClient.requestLEScan(
        { services: NATIVE_BLE_SERVICES, allowDuplicates: false },
        (result) => {
          if (result.device.deviceId === opts.deviceId) found = true;
        },
      );
      const start = Date.now();
      while (Date.now() - start < ms) {
        if (found) break;
        await new Promise((r) => setTimeout(r, 100));
      }
    } catch { /* ignore */ }
    try { await BleClient.stopLEScan(); } catch { /* ignore */ }
    return found;
  }

  const onDisc = () => {
    for (const cb of disconnectHandlers) {
      try { cb(); } catch { /* ignore */ }
    }
  };

  async function tryConnect(timeout: number): Promise<void> {
    await BleClient.connect(opts.deviceId, onDisc, { timeout });
  }

  // Tentativa 1: reaquece cache + connect com 30s (ELM327 clones no iOS
  // costumam levar 12–20s no primeiro pareamento GATT).
  await warmPeripheralCache(4000);
  let connectError: unknown = null;
  try {
    await tryConnect(30000);
  } catch (e) {
    connectError = e;
  }

  // Tentativa 2: se falhou, garante disconnect + rescan mais longo + retry.
  if (connectError) {
    try { await BleClient.disconnect(opts.deviceId); } catch { /* ignore */ }
    await new Promise((r) => setTimeout(r, 800));
    const stillThere = await warmPeripheralCache(6000);
    if (!stillThere) {
      throw new Error(
        "O dongle parou de anunciar antes de conseguirmos conectar. Desligue-o (retire do OBD por 5s), " +
          "religue e tente de novo. Confirme também que ele NÃO está pareado em Ajustes > Bluetooth " +
          "do iPhone (ELM327 BLE nunca aparece pareado no sistema) nem aberto em outro app.",
      );
    }
    try {
      await tryConnect(30000);
      connectError = null;
    } catch (e) {
      connectError = e;
    }
  }

  if (connectError) {
    const msg = connectError instanceof Error ? connectError.message : String(connectError);
    if (/timeout/i.test(msg)) {
      throw new Error(
        "Tempo esgotado ao conectar no dongle após 2 tentativas. Dicas: (1) desligue e religue o dongle OBD (retire do carro por 5s), " +
          "(2) confirme que ele NÃO está pareado/aberto em outro app (Torque, Car Scanner) nem em Ajustes > Bluetooth do iPhone, " +
          "(3) mantenha o iPhone a ≤1 m do dongle durante a conexão.",
      );
    }
    throw new Error(`Falha ao conectar no dongle: ${msg}`);
  }

  // iOS às vezes retorna a lista de serviços vazia se getServices é chamado
  // imediatamente após o connect resolver — dá tempo do CoreBluetooth
  // completar o discovery.
  await new Promise((r) => setTimeout(r, 800));

  // Descobre os serviços realmente expostos pelo dongle e casa com um perfil.
  type BleService = { uuid: string; characteristics: Array<{ uuid: string; properties?: Record<string, boolean> }> };
  // Alguns dongles no iOS demoram até o segundo `getServices` retornar a
  // lista completa (o primeiro sai antes do discovery concluir). Reintenta
  // até 3x, com 500ms entre tentativas, e só desiste se continuar vazio.
  let services: BleService[] = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      services = (await BleClient.getServices(opts.deviceId)) as unknown as BleService[];
    } catch {
      services = [];
    }
    if (services.length > 0) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  const svcSet = new Set(services.map((s) => s.uuid.toLowerCase()));

  let profile: (typeof NATIVE_BLE_PROFILES)[number] | null = null;
  for (const p of NATIVE_BLE_PROFILES) {
    if (svcSet.has(p.service)) {
      const svc = services.find((s) => s.uuid.toLowerCase() === p.service);
      const chars = new Set((svc?.characteristics ?? []).map((c) => c.uuid.toLowerCase()));
      if (chars.has(p.writeChar) && chars.has(p.notifyChar)) {
        profile = p;
        break;
      }
    }
  }

  if (!profile) {
    try { await BleClient.disconnect(opts.deviceId); } catch { /* ignore */ }
    throw new Error(
      "Este dongle Bluetooth não expõe um perfil ELM327 reconhecido (FFE0/FFE1, FFF0 split ou Nordic UART). " +
        "Verifique se é um ELM327 BLE genuíno.",
    );
  }
  lastNativeBleProfileLabel = profile.label;

  // writeWithoutResponse quando disponível (muito mais rápido no ELM327).
  const svcMeta = services.find((s) => s.uuid.toLowerCase() === profile!.service);
  const writeCharMeta = svcMeta?.characteristics.find((c) => c.uuid.toLowerCase() === profile!.writeChar);
  const canWriteWithoutResponse = writeCharMeta?.properties?.writeWithoutResponse === true;

  const core = createElm327Core({
    deviceName: opts.deviceName || "ELM327 (BLE)",
    transport: "native-ble",
    write: async (data) => {
      // BleClient espera DataView.
      const view = new DataView(
        data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer,
      );
      if (canWriteWithoutResponse) {
        await BleClient.writeWithoutResponse(opts.deviceId, profile!.service, profile!.writeChar, view);
      } else {
        await BleClient.write(opts.deviceId, profile!.service, profile!.writeChar, view);
      }
    },
    disconnect: async () => {
      try {
        await BleClient.stopNotifications(opts.deviceId, profile!.service, profile!.notifyChar);
      } catch { /* ignore */ }
      try { await BleClient.disconnect(opts.deviceId); } catch { /* ignore */ }
    },
    onDisconnect: (cb) => { disconnectHandlers.push(cb); },
  });

  // Notificações — o callback recebe um DataView.
  await BleClient.startNotifications(
    opts.deviceId,
    profile.service,
    profile.notifyChar,
    (value) => {
      try {
        core.feed(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
      } catch { /* ignore chunks malformados */ }
    },
  );

  return core;
}

