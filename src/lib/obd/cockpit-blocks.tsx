// Catálogo de BLOCOS do cockpit OBD.
//
// Cada bloco é um pedaço atômico do painel que o usuário pode arrastar,
// promover a hero (grande), ocultar ou trocar. A renderização é trivial
// porque a leitura real vem pronta no `BlockContext` montado em
// `obd-pro-mobile.tsx` — aqui só formatamos.
//
// NUNCA inventar valor. Sem leitura → mostra "—". Sem PID suportado pelo
// veículo → mostra "—" também (a UI sabe distinguir pelo `state` na fonte).
import type { LucideIcon } from "lucide-react";
import {
  Activity, AlertTriangle, Battery, BatteryCharging, Bolt, Car, Flame,
  Fuel, Gauge, Heart, Hash, ScanLine, Settings2, Thermometer, Wind,
} from "lucide-react";

export type BlockId =
  | "speed" | "rpm" | "coolant" | "load" | "throttle" | "intake"
  | "battery12v" | "soc" | "soh" | "fuel" | "maf" | "map"
  | "dtcs" | "vin" | "health" | "connection";

export type BlockValue = {
  /** Valor já formatado para exibição ("48", "—", "P0420 +2"). */
  display: string;
  unit?: string;
  /** Texto auxiliar opcional (1 linha curta). */
  hint?: string;
  /** Cor semântica. Default = neutro (sem cor). */
  tone?: "neutral" | "ok" | "warn" | "bad" | "accent";
};

export type BlockContext = {
  /** Snapshot de PIDs já mesclado (real + demo + cache). Mesmo formato do OverviewTab. */
  values: Record<string, { value?: number | null; unit?: string }>;
  /** Estado de saúde calculado (pode ser null). */
  healthScore: number | null;
  /** SoH da bateria de tração (pode ser null). */
  batterySoh: number | null;
  /** DTCs ativos (lista de códigos). */
  activeDtcs: string[];
  /** VIN lido (Mode 09) ou null. */
  vin: string | null;
  /** Nome do veículo cadastrado (fallback). */
  vehicleName: string;
  /** ELM327 / latência. */
  connection: { connected: boolean; deviceName?: string; latencyMs?: number | null };
  /** Tem motor a combustão? (powertrain). */
  hasEngine: boolean;
  /** Tem bateria de tração HV? */
  hasBattery: boolean;
};

export type BlockDef = {
  id: BlockId;
  label: string;     // "Velocidade"
  short: string;     // "VEL"
  icon: LucideIcon;
  /** Categoria — usada apenas no picker. */
  category: "motor" | "elétrico" | "identificação" | "diagnóstico" | "sistema";
  /** Bloco aplicável a este powertrain? Default: sempre. */
  appliesTo?: (ctx: BlockContext) => boolean;
  resolve: (ctx: BlockContext) => BlockValue;
};

const num = (v: unknown, digits = 0): string => {
  if (typeof v !== "number" || !isFinite(v)) return "—";
  return digits === 0 ? Math.round(v).toString() : v.toFixed(digits);
};

export const COCKPIT_BLOCKS: Record<BlockId, BlockDef> = {
  speed: {
    id: "speed", label: "Velocidade", short: "VEL", icon: Gauge, category: "motor",
    resolve: ({ values }) => ({ display: num(values["010D"]?.value), unit: "km/h" }),
  },
  rpm: {
    id: "rpm", label: "Rotação", short: "RPM", icon: Flame, category: "motor",
    appliesTo: (c) => c.hasEngine,
    resolve: ({ values }) => ({ display: num(values["010C"]?.value), unit: "rpm" }),
  },
  coolant: {
    id: "coolant", label: "Temp. motor", short: "T-MOT", icon: Thermometer, category: "motor",
    appliesTo: (c) => c.hasEngine,
    resolve: ({ values }) => {
      const v = values["0105"]?.value;
      const tone: BlockValue["tone"] = typeof v === "number" && v > 105 ? "warn" : "neutral";
      return { display: num(v), unit: "°C", tone };
    },
  },
  load: {
    id: "load", label: "Carga motor", short: "CARGA", icon: Activity, category: "motor",
    appliesTo: (c) => c.hasEngine,
    resolve: ({ values }) => ({ display: num(values["0104"]?.value), unit: "%" }),
  },
  throttle: {
    id: "throttle", label: "Acelerador", short: "ACEL", icon: Activity, category: "motor",
    resolve: ({ values }) => ({ display: num(values["0111"]?.value), unit: "%" }),
  },
  intake: {
    id: "intake", label: "Admissão", short: "ADM", icon: Wind, category: "motor",
    appliesTo: (c) => c.hasEngine,
    resolve: ({ values }) => ({ display: num(values["010F"]?.value), unit: "°C" }),
  },
  battery12v: {
    id: "battery12v", label: "Bateria 12V", short: "12V", icon: Battery, category: "elétrico",
    resolve: ({ values }) => {
      const v = values["0142"]?.value;
      const tone: BlockValue["tone"] = typeof v === "number" && v < 12.2 ? "warn" : "neutral";
      return { display: num(v, 1), unit: "V", tone };
    },
  },
  soc: {
    id: "soc", label: "SoC tração", short: "SOC", icon: BatteryCharging, category: "elétrico",
    appliesTo: (c) => c.hasBattery,
    resolve: ({ values }) => {
      const v = values["015B"]?.value;
      const tone: BlockValue["tone"] = typeof v === "number" && v < 20 ? "bad" : "neutral";
      return { display: num(v), unit: "%", tone };
    },
  },
  soh: {
    id: "soh", label: "SoH bateria", short: "SOH", icon: Heart, category: "elétrico",
    appliesTo: (c) => c.hasBattery,
    resolve: ({ batterySoh }) => {
      if (batterySoh == null) return { display: "—", unit: "%", hint: "Sem leitura" };
      const tone: BlockValue["tone"] = batterySoh < 80 ? "warn" : "neutral";
      return { display: num(batterySoh), unit: "%", tone };
    },
  },
  fuel: {
    id: "fuel", label: "Combustível", short: "COMB", icon: Fuel, category: "motor",
    appliesTo: (c) => c.hasEngine,
    resolve: ({ values }) => {
      const v = values["012F"]?.value;
      const tone: BlockValue["tone"] = typeof v === "number" && v < 15 ? "bad" : "neutral";
      return { display: num(v), unit: "%", tone };
    },
  },
  maf: {
    id: "maf", label: "MAF", short: "MAF", icon: Wind, category: "motor",
    appliesTo: (c) => c.hasEngine,
    resolve: ({ values }) => ({ display: num(values["0110"]?.value, 1), unit: "g/s" }),
  },
  map: {
    id: "map", label: "MAP", short: "MAP", icon: Wind, category: "motor",
    appliesTo: (c) => c.hasEngine,
    resolve: ({ values }) => ({ display: num(values["010B"]?.value), unit: "kPa" }),
  },
  dtcs: {
    id: "dtcs", label: "DTCs ativos", short: "DTC", icon: AlertTriangle, category: "diagnóstico",
    resolve: ({ activeDtcs }) => {
      if (activeDtcs.length === 0) return { display: "0", hint: "sem códigos", tone: "ok" };
      return { display: String(activeDtcs.length), hint: activeDtcs.slice(0, 2).join(", "), tone: "bad" };
    },
  },
  vin: {
    id: "vin", label: "VIN", short: "VIN", icon: Hash, category: "identificação",
    resolve: ({ vin }) => vin
      ? { display: vin.slice(-6), hint: "Mode 09" }
      : { display: "—", hint: "Não lido" },
  },
  health: {
    id: "health", label: "Saúde geral", short: "SAÚDE", icon: Heart, category: "sistema",
    resolve: ({ healthScore }) => {
      if (healthScore == null) return { display: "—", unit: "%" };
      const tone: BlockValue["tone"] = healthScore < 60 ? "bad" : healthScore < 80 ? "warn" : "ok";
      return { display: num(healthScore), unit: "%", tone };
    },
  },
  connection: {
    id: "connection", label: "Conexão", short: "ELM327", icon: ScanLine, category: "sistema",
    resolve: ({ connection }) => {
      if (!connection.connected) return { display: "OFF", hint: "Sem dongle", tone: "bad" };
      const lat = connection.latencyMs;
      return {
        display: typeof lat === "number" ? `${Math.round(lat)}` : "ON",
        unit: typeof lat === "number" ? "ms" : undefined,
        hint: connection.deviceName,
        tone: "ok",
      };
    },
  },
};

export const ALL_BLOCK_IDS: BlockId[] = Object.keys(COCKPIT_BLOCKS) as BlockId[];

/** Default sensato por tipo de propulsão. */
export function defaultLayoutFor(ctx: Pick<BlockContext, "hasEngine" | "hasBattery">): {
  hero: BlockId; cells: BlockId[];
} {
  if (ctx.hasBattery && !ctx.hasEngine) {
    return { hero: "soc", cells: ["speed", "battery12v", "soh", "health", "dtcs", "connection"] };
  }
  if (ctx.hasBattery && ctx.hasEngine) {
    return { hero: "speed", cells: ["rpm", "soc", "coolant", "battery12v", "dtcs", "fuel"] };
  }
  return { hero: "speed", cells: ["rpm", "coolant", "load", "battery12v", "dtcs", "fuel"] };
}

export const TONE_VAR: Record<NonNullable<BlockValue["tone"]>, string> = {
  neutral: "var(--obd-fg)",
  ok: "#22c55e",
  warn: "#f59e0b",
  bad: "#ef4444",
  accent: "var(--obd-accent)",
};

// Lucide icon resolution helper for the picker.
export { Car, Settings2, Bolt };
