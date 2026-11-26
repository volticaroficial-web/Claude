// Detecta o tipo de tração do veículo a partir dos dados que o usuário
// já cadastrou na garagem (modelo, versão, especificações técnicas).

export type Powertrain = "BEV" | "PHEV" | "HEV" | "ICE";

export interface PowertrainInfo {
  type: Powertrain;
  label: string;
  short: string;
  hasBattery: boolean;
  hasEngine: boolean;
  hasFuel: boolean;
  description: string;
}

const POWERTRAIN_META: Record<Powertrain, Omit<PowertrainInfo, "type">> = {
  BEV: {
    label: "100% Elétrico",
    short: "EV",
    hasBattery: true,
    hasEngine: false,
    hasFuel: false,
    description: "Veículo movido exclusivamente por motor elétrico e bateria.",
  },
  PHEV: {
    label: "Híbrido Plug-in",
    short: "PHEV",
    hasBattery: true,
    hasEngine: true,
    hasFuel: true,
    description: "Híbrido com bateria recarregável na tomada + motor a combustão.",
  },
  HEV: {
    label: "Híbrido",
    short: "HEV",
    hasBattery: true,
    hasEngine: true,
    hasFuel: true,
    description: "Motor elétrico assiste o motor a combustão; bateria recarregada em rodagem.",
  },
  ICE: {
    label: "Combustão",
    short: "ICE",
    hasBattery: false,
    hasEngine: true,
    hasFuel: true,
    description: "Motor a combustão interna tradicional.",
  },
};

type Heuristic = {
  modelText?: string | null;
  brandText?: string | null;
  versionName?: string | null;
  modelType?: string | null; // ev / hybrid / phev / ice
  batteryKwh?: number | null;
  motorKw?: number | null;
  rangeKm?: number | null;
};

export function detectPowertrain(input: Heuristic): PowertrainInfo {
  const text = [
    input.modelText,
    input.brandText,
    input.versionName,
    input.modelType,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const hasPlugIn = /\b(phev|plug[\s-]?in|plug in hybrid)\b/.test(text);
  const hasHybrid = /\b(hybrid|híbrido|hibrido|hev|mhev|self charging|self-charging|recharge)\b/.test(text);
  const hasEv = /\b(ev|bev|elétrico|eletrico|100% electric|fully electric)\b/.test(text);

  let type: Powertrain;

  if (hasPlugIn) {
    type = "PHEV";
  } else if (hasHybrid && !hasEv) {
    type = "HEV";
  } else if (hasEv) {
    type = "BEV";
  } else if (input.modelType === "ev") {
    type = "BEV";
  } else if (input.modelType === "phev") {
    type = "PHEV";
  } else if (input.modelType === "hybrid") {
    type = "HEV";
  } else if (input.batteryKwh != null && input.batteryKwh >= 30) {
    // Bateria grande = provável BEV
    type = "BEV";
  } else if (input.batteryKwh != null && input.batteryKwh >= 5) {
    // Bateria média = híbrido plug-in
    type = "PHEV";
  } else if (input.motorKw != null && input.motorKw > 0 && (input.batteryKwh ?? 0) > 0) {
    type = "HEV";
  } else {
    type = "ICE";
  }

  return { type, ...POWERTRAIN_META[type] };
}
