// Demo store global — controla valores simulados de PIDs OBD em tempo real.
// Quando enabled=true, mostradores, gauges e cards leem daqui em vez dos dados reais.

import { useEffect, useState } from "react";

const KEY = "volticar-obd-demo-live";

export type DemoState = {
  enabled: boolean;
  rpm: number;
  speed: number;
  coolantTemp: number;
  voltage: number;
  engineLoad: number;
  intakeTemp: number;
  throttle: number;
  fuelLevel: number;
  dtcs: string[];
  healthScore: number;
};

const DEFAULT: DemoState = {
  enabled: false,
  rpm: 1850,
  speed: 62,
  coolantTemp: 91,
  voltage: 13.9,
  engineLoad: 42,
  intakeTemp: 34,
  throttle: 22,
  fuelLevel: 68,
  dtcs: ["P0420", "P0171"],
  healthScore: 78,
};

function read(): DemoState {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    return { ...DEFAULT, ...JSON.parse(raw) };
  } catch { return DEFAULT; }
}

function write(s: DemoState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new CustomEvent("obd-demo-change", { detail: s }));
}

export function getDemoState(): DemoState {
  return read();
}

export function setDemoState(patch: Partial<DemoState>) {
  const cur = read();
  write({ ...cur, ...patch });
}

export function useDemoState(): [DemoState, (p: Partial<DemoState>) => void] {
  const [s, setS] = useState<DemoState>(() => read());
  useEffect(() => {
    const onChange = (e: Event) => {
      const ce = e as CustomEvent<DemoState>;
      setS(ce.detail ?? read());
    };
    const onStorage = () => setS(read());
    window.addEventListener("obd-demo-change", onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("obd-demo-change", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return [s, setDemoState];
}

// Helper: aplica simulação aos PIDs comuns
export function demoOverrideSummary(
  real: Record<string, { value?: number; unit?: string; label?: string }>,
): Record<string, { value?: number; unit?: string; label?: string }> {
  const d = read();
  if (!d.enabled) return real;
  return {
    ...real,
    "010C": { value: d.rpm, unit: "rpm", label: "RPM" },
    "010D": { value: d.speed, unit: "km/h", label: "Velocidade" },
    "0105": { value: d.coolantTemp, unit: "°C", label: "Temp. líquido" },
    "0142": { value: d.voltage, unit: "V", label: "Tensão" },
    "0104": { value: d.engineLoad, unit: "%", label: "Carga motor" },
    "010F": { value: d.intakeTemp, unit: "°C", label: "Temp. admissão" },
    "0111": { value: d.throttle, unit: "%", label: "Borboleta" },
    "012F": { value: d.fuelLevel, unit: "%", label: "Combustível" },
  };
}
