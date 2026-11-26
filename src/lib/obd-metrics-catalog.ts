// Catálogo central de métricas exibíveis na OBD.
// Cada métrica define como é obtida (PID OBD2 ou cálculo derivado),
// unidade, ícone, faixa esperada e compatibilidade por tipo de tração.

import {
  Battery, Zap, Thermometer, Gauge, Activity, Fuel, Wind, Droplets,
  TrendingUp, AlertCircle, Leaf, Cpu, Timer, Snowflake, Flame,
  type LucideIcon,
} from "lucide-react";
import type { Powertrain } from "./obd-powertrain";

export type MetricCategory = "battery" | "engine" | "consumption" | "thermal" | "electric" | "diagnostic" | "performance";

export interface MetricDef {
  key: string;
  label: string;
  shortLabel?: string;
  unit: string;
  icon: LucideIcon;
  color: string;
  category: MetricCategory;
  // PID OBD2 (hex string, ex: "0142" para tensão da bateria de controle)
  pid?: string;
  // Tipo de tração compatível; undefined = todos
  powertrains?: Powertrain[];
  // Faixa de valores típica/saudável (para indicadores e validação de alertas)
  min?: number;
  max?: number;
  healthyMin?: number;
  healthyMax?: number;
  // Como obter o valor a partir do summary da sessão (jsonb com chaves = PIDs)
  // ou de dados derivados (bateria computada, viagens, etc.)
  source: "pid" | "derived";
  derivedFrom?: "battery" | "trips" | "health" | "vehicle" | "live";
  derivedField?: string;
  /** PIDs SAE J1979 necessários para uma métrica derivada "live". O picker
   *  só marca como "Suportado" se TODOS estiverem no PID Discovery da ECU. */
  requiresPids?: string[];
  /** Calcula valor a partir das leituras ao vivo (PID hex maiúsculo -> número). */
  computeLive?: (pids: Record<string, number>) => number | null;
  /** Margem de erro típica do cálculo (ex.: "±5%"). Exibida no card. */
  confidence?: string;
  description: string;
  // Fórmula/explicação de como o valor é calculado (apenas para métricas derivadas).
  // Exibida ao tocar no ícone (!) do card.
  formula?: string;
}

export const METRICS_CATALOG: MetricDef[] = [
  // ─── Bateria (BEV/HEV/PHEV) ────────────────────────────────────────
  {
    key: "soc",
    label: "Carga da Bateria",
    shortLabel: "SoC",
    unit: "%",
    icon: Battery,
    color: "#10b981",
    category: "battery",
    pid: "015B",
    powertrains: ["BEV", "PHEV", "HEV"],
    min: 0, max: 100, healthyMin: 20, healthyMax: 90,
    source: "pid",
    description: "Nível atual da bateria de tração (State of Charge).",
  },
  {
    key: "soh",
    label: "Saúde da Bateria",
    shortLabel: "SoH",
    unit: "%",
    icon: Activity,
    color: "#3b82f6",
    category: "battery",
    powertrains: ["BEV", "PHEV", "HEV"],
    min: 0, max: 100, healthyMin: 80,
    source: "derived",
    derivedFrom: "battery",
    derivedField: "healthPercent",
    description: "Capacidade restante da bateria comparada à original.",
    formula: "SoH = (capacidade atual estimada ÷ capacidade nominal de fábrica) × 100. A capacidade atual vem do BMS via UDS (Mode 22) quando disponível, ou é estimada cruzando ciclos de carga registrados com a degradação típica do modelo.",
  },
  {
    key: "battery_voltage",
    label: "Tensão da Bateria",
    shortLabel: "Volt",
    unit: "V",
    icon: Zap,
    color: "#8b5cf6",
    category: "battery",
    pid: "0142",
    healthyMin: 12.4, healthyMax: 14.7,
    source: "pid",
    description: "Tensão do sistema elétrico (12V auxiliar ou pack HV).",
  },
  {
    key: "battery_temp",
    label: "Temperatura da Bateria",
    shortLabel: "T.Bat",
    unit: "°C",
    icon: Thermometer,
    color: "#f97316",
    category: "thermal",
    powertrains: ["BEV", "PHEV", "HEV"],
    healthyMin: 15, healthyMax: 40,
    source: "pid",
    pid: "015C",
    description: "Temperatura média do pack de baterias.",
  },
  // ─── Combustível (ICE/HEV/PHEV) ────────────────────────────────────
  {
    key: "fuel_level",
    label: "Nível de Combustível",
    shortLabel: "Comb.",
    unit: "%",
    icon: Fuel,
    color: "#f59e0b",
    category: "consumption",
    pid: "012F",
    powertrains: ["ICE", "HEV", "PHEV"],
    min: 0, max: 100, healthyMin: 15,
    source: "pid",
    description: "Quantidade de combustível restante no tanque.",
  },
  {
    key: "fuel_consumption",
    label: "Consumo Médio",
    unit: "km/L",
    icon: Droplets,
    color: "#10b981",
    category: "consumption",
    powertrains: ["ICE", "HEV", "PHEV"],
    source: "derived",
    derivedFrom: "trips",
    derivedField: "avgConsumption",
    description: "Eficiência média nas últimas viagens.",
    formula: "km/L = Σ(km percorridos) ÷ Σ(litros consumidos) nas últimas viagens registradas. Litros vêm do PID 015E (L/h) integrado no tempo, ou da diferença de nível (012F) × capacidade do tanque.",
  },
  {
    key: "ev_consumption",
    label: "Consumo Elétrico",
    unit: "kWh/100km",
    icon: Zap,
    color: "#3b82f6",
    category: "consumption",
    powertrains: ["BEV", "PHEV"],
    source: "derived",
    derivedFrom: "trips",
    derivedField: "evConsumption",
    description: "Consumo médio de energia da bateria.",
    formula: "kWh/100km = (ΔSoC × capacidade útil da bateria) ÷ (km percorridos ÷ 100). ΔSoC é a queda do PID 015B durante a viagem; a capacidade vem da ficha do veículo.",
  },
  // ─── Motor / Térmica ────────────────────────────────────────────────
  {
    key: "rpm",
    label: "Rotação do Motor",
    shortLabel: "RPM",
    unit: "rpm",
    icon: Gauge,
    color: "#ef4444",
    category: "engine",
    pid: "010C",
    powertrains: ["ICE", "HEV", "PHEV"],
    min: 0, max: 8000, healthyMax: 4500,
    source: "pid",
    description: "Velocidade de rotação do motor a combustão.",
  },
  {
    key: "engine_temp",
    label: "Temperatura do Motor",
    shortLabel: "T.Mot",
    unit: "°C",
    icon: Flame,
    color: "#f97316",
    category: "thermal",
    pid: "0105",
    powertrains: ["ICE", "HEV", "PHEV"],
    healthyMin: 75, healthyMax: 105,
    source: "pid",
    description: "Temperatura do líquido de arrefecimento.",
  },
  {
    key: "intake_temp",
    label: "Temperatura Admissão",
    shortLabel: "T.Adm",
    unit: "°C",
    icon: Wind,
    color: "#06b6d4",
    category: "thermal",
    pid: "010F",
    powertrains: ["ICE", "HEV", "PHEV"],
    source: "pid",
    description: "Ar admitido pelo coletor de admissão.",
  },
  {
    key: "ambient_temp",
    label: "Temperatura Externa",
    shortLabel: "T.Ext",
    unit: "°C",
    icon: Snowflake,
    color: "#06b6d4",
    category: "thermal",
    pid: "0146",
    source: "pid",
    description: "Temperatura ambiente captada pelo sensor.",
  },
  // ─── Performance / Velocidade ────────────────────────────────────
  {
    key: "speed",
    label: "Velocidade",
    unit: "km/h",
    icon: Gauge,
    color: "#0ea5e9",
    category: "performance",
    pid: "010D",
    min: 0, max: 250,
    source: "pid",
    description: "Velocidade instantânea do veículo.",
  },
  {
    key: "throttle",
    label: "Acelerador",
    unit: "%",
    icon: TrendingUp,
    color: "#f59e0b",
    category: "performance",
    pid: "0111",
    min: 0, max: 100,
    source: "pid",
    description: "Posição do pedal do acelerador.",
  },
  // ─── Diagnóstico ────────────────────────────────────────────────
  {
    key: "dtc_count",
    label: "Códigos de Falha",
    shortLabel: "DTC",
    unit: "",
    icon: AlertCircle,
    color: "#ef4444",
    category: "diagnostic",
    healthyMax: 0,
    source: "derived",
    derivedFrom: "health",
    derivedField: "dtcCount",
    description: "Quantidade de DTCs ativos na ECU.",
    formula: "Contagem dos códigos retornados pelo Mode 03 (DTCs confirmados) + Mode 07 (pendentes), sem duplicar códigos repetidos entre módulos.",
  },
  {
    key: "health_score",
    label: "Saúde Geral",
    unit: "%",
    icon: Activity,
    color: "#10b981",
    category: "diagnostic",
    min: 0, max: 100, healthyMin: 70,
    source: "derived",
    derivedFrom: "health",
    derivedField: "score",
    description: "Pontuação consolidada de saúde do veículo.",
    formula: "Score 0–100 ponderado: 40% SoH da bateria + 30% ausência de DTCs (−10 pts por DTC confirmado, −5 pendente) + 15% temperaturas dentro da faixa saudável + 15% tensão 12V estável. Quanto maior, melhor.",
  },
  {
    key: "regen_energy",
    label: "Regeneração",
    unit: "kWh",
    icon: Leaf,
    color: "#10b981",
    category: "electric",
    powertrains: ["BEV", "PHEV", "HEV"],
    source: "derived",
    derivedFrom: "trips",
    derivedField: "regenEnergy",
    description: "Energia recuperada nas frenagens.",
    formula: "Σ dos ganhos positivos de SoC × capacidade útil da bateria durante a viagem (quando o veículo está desacelerando/freando, identificado por velocidade caindo e potência negativa).",
  },
  {
    key: "range_estimated",
    label: "Autonomia Estimada",
    shortLabel: "Range",
    unit: "km",
    icon: Timer,
    color: "#8b5cf6",
    category: "battery",
    powertrains: ["BEV", "PHEV"],
    source: "derived",
    derivedFrom: "vehicle",
    derivedField: "rangeKm",
    description: "Autonomia projetada com base no SoC e consumo médio.",
    formula: "BEV: (SoC% × capacidade kWh ÷ 100) ÷ consumo médio (kWh/km). PHEV/HÍB./COMB.: nível de combustível (012F) × capacidade do tanque × km/L médio das últimas viagens. Se faltar consumo real, usamos o valor da ficha do veículo.",
  },
  {
    key: "odometer",
    label: "Hodômetro",
    unit: "km",
    icon: Cpu,
    color: "#64748b",
    category: "diagnostic",
    source: "derived",
    derivedFrom: "vehicle",
    derivedField: "currentKm",
    description: "Quilometragem atual do veículo.",
  },
  // ─── PIDs adicionais (todos reais, lidos via OBD2) ──────────────────
  { key: "maf", label: "MAF (Fluxo de Ar)", unit: "g/s", icon: Wind, color: "#06b6d4", category: "engine", pid: "0110", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Massa de ar admitida pelo motor." },
  { key: "map", label: "Pressão do Coletor", unit: "kPa", icon: Gauge, color: "#a78bfa", category: "engine", pid: "010B", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Pressão absoluta do coletor de admissão." },
  { key: "baro", label: "Pressão Barométrica", unit: "kPa", icon: Gauge, color: "#64748b", category: "engine", pid: "0133", source: "pid", description: "Pressão atmosférica medida pela ECU." },
  { key: "engine_load", label: "Carga do Motor", unit: "%", icon: Activity, color: "#f59e0b", category: "engine", pid: "0104", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Carga calculada do motor em %." },
  { key: "engine_load_abs", label: "Carga Absoluta", unit: "%", icon: Activity, color: "#f59e0b", category: "engine", pid: "0143", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Carga absoluta do motor." },
  { key: "fuel_rate", label: "Consumo Instantâneo", unit: "L/h", icon: Fuel, color: "#f59e0b", category: "consumption", pid: "015E", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Vazão de combustível em tempo real." },
  { key: "stft_b1", label: "Ajuste Curto Comb. B1", unit: "%", icon: Activity, color: "#22d3ee", category: "engine", pid: "0106", powertrains: ["ICE","HEV","PHEV"], source: "pid", healthyMin: -10, healthyMax: 10, description: "Correção de curto prazo na mistura (Banco 1)." },
  { key: "ltft_b1", label: "Ajuste Longo Comb. B1", unit: "%", icon: Activity, color: "#22d3ee", category: "engine", pid: "0107", powertrains: ["ICE","HEV","PHEV"], source: "pid", healthyMin: -10, healthyMax: 10, description: "Correção de longo prazo na mistura (Banco 1)." },
  { key: "timing_advance", label: "Avanço de Ignição", unit: "°", icon: Flame, color: "#ef4444", category: "engine", pid: "010E", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Ângulo de avanço da centelha." },
  { key: "boost", label: "Pressão do Turbo", unit: "kPa", icon: Wind, color: "#3b82f6", category: "performance", pid: "0170", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Pressão de sobrealimentação." },
  { key: "turbo_rpm", label: "Velocidade do Turbo", unit: "rpm", icon: Gauge, color: "#3b82f6", category: "performance", pid: "0174", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Rotação do turbocompressor." },
  { key: "exhaust_temp", label: "Temp. Gases Escape", unit: "°C", icon: Flame, color: "#ef4444", category: "thermal", pid: "0178", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Temperatura dos gases de escape." },
  { key: "egr_cmd", label: "EGR Comandada", unit: "%", icon: Wind, color: "#64748b", category: "engine", pid: "012C", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Comando para válvula EGR." },
  { key: "egr_err", label: "Erro EGR", unit: "%", icon: AlertCircle, color: "#f59e0b", category: "engine", pid: "012D", powertrains: ["ICE","HEV","PHEV"], source: "pid", healthyMin: -5, healthyMax: 5, description: "Diferença entre EGR comandado e medido." },
  { key: "evap_purge", label: "Purga Evaporativa", unit: "%", icon: Wind, color: "#64748b", category: "engine", pid: "012E", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Comando da válvula de purga do cânister." },
  { key: "throttle_cmd", label: "Acelerador Comandado", unit: "%", icon: TrendingUp, color: "#f59e0b", category: "performance", pid: "014C", source: "pid", description: "Posição comandada pela ECU." },
  { key: "ethanol_pct", label: "% Etanol", unit: "%", icon: Droplets, color: "#10b981", category: "consumption", pid: "0152", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Percentual de etanol no combustível (flex)." },
  { key: "torque_req", label: "Torque Solicitado", unit: "%", icon: TrendingUp, color: "#a78bfa", category: "performance", pid: "0161", source: "pid", description: "Torque solicitado pelo motorista." },
  { key: "torque_actual", label: "Torque Real", unit: "%", icon: TrendingUp, color: "#a78bfa", category: "performance", pid: "0162", source: "pid", description: "Torque real entregue pelo motor." },
  { key: "engine_runtime", label: "Tempo Motor Ligado", unit: "s", icon: Timer, color: "#64748b", category: "engine", pid: "017F", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Tempo total com o motor em funcionamento." },
  { key: "dist_mil", label: "Distância c/ MIL", unit: "km", icon: AlertCircle, color: "#ef4444", category: "diagnostic", pid: "0121", source: "pid", description: "KM rodados com a luz de injeção acesa." },
  { key: "dist_clear", label: "Distância pós-DTC clear", unit: "km", icon: Cpu, color: "#64748b", category: "diagnostic", pid: "0131", source: "pid", description: "KM desde o último apagamento de DTC." },
  { key: "mil_time", label: "Tempo c/ MIL Ligada", unit: "min", icon: Timer, color: "#ef4444", category: "diagnostic", pid: "014D", source: "pid", description: "Minutos com a luz de injeção acesa." },
  { key: "warmups_clear", label: "Warm-ups pós-DTC", unit: "", icon: Flame, color: "#64748b", category: "diagnostic", pid: "0130", source: "pid", description: "Ciclos de aquecimento desde o reset de DTC." },
  { key: "cat_temp_b1s1", label: "Temp. Catalisador B1S1", unit: "°C", icon: Flame, color: "#ef4444", category: "thermal", pid: "013C", powertrains: ["ICE","HEV","PHEV"], source: "pid", description: "Temperatura do catalisador (Banco 1, Sensor 1)." },

  // ─── Métricas DERIVADAS ao vivo (calculadas a partir de PIDs reais) ──
  // Cada uma declara `requiresPids` para que o picker indique disponibilidade
  // (OK / N/SUP) exatamente como faz com PIDs nativos. Fórmulas SAE J1979.
  // Servem para QUALQUER marca/modelo cujos PIDs base existirem na ECU.
  {
    key: "fuel_lph_maf",
    label: "Consumo Inst. (MAF)",
    shortLabel: "L/h MAF",
    unit: "L/h",
    icon: Fuel, color: "#16a34a", category: "consumption",
    powertrains: ["ICE","HEV","PHEV"],
    source: "derived", derivedFrom: "live",
    requiresPids: ["0110"],
    confidence: "±5%",
    description: "Consumo instantâneo derivado do MAF (massa de ar admitida).",
    formula: "L/h = MAF(g/s) × 3600 ÷ (AFR × densidade). Gasolina AFR=14.7 ρ=745 g/L; etanol AFR=9.0 ρ=789 g/L. Quando o PID 0152 (% etanol) existe, AFR e ρ são misturados linearmente. Fonte: SAE J1979 + AFR estequiométrico (NIST).",
    computeLive: (p) => {
      const maf = p["0110"]; if (!Number.isFinite(maf)) return null;
      const e = Number.isFinite(p["0152"]) ? Math.max(0, Math.min(100, p["0152"])) / 100 : 0;
      const afr = 14.7 * (1 - e) + 9.0 * e;
      const rho = 745 * (1 - e) + 789 * e;
      return (maf * 3600) / (afr * rho);
    },
  },
  {
    key: "fuel_lph_sd",
    label: "Consumo Inst. (Speed Density)",
    shortLabel: "L/h SD",
    unit: "L/h",
    icon: Fuel, color: "#f59e0b", category: "consumption",
    powertrains: ["ICE","HEV","PHEV"],
    source: "derived", derivedFrom: "live",
    requiresPids: ["010B","010C","0105"],
    confidence: "±15%",
    description: "Consumo estimado por Speed Density quando não há MAF.",
    formula: "MAF_est(g/s) = (RPM/2 × VE × MAP × Vd) ÷ (60 × R × T). Usando VE=0,8 e Vd=1,8 L como referência (ajustável). Depois aplica L/h = MAF×3600 ÷ (AFR×ρ). Fonte: equação ideal dos gases + AFR estequiométrico.",
    computeLive: (p) => {
      const map = p["010B"], rpm = p["010C"], ectC = p["0105"];
      if (![map, rpm, ectC].every(Number.isFinite) || rpm <= 0) return null;
      const VE = 0.8, Vd_L = 1.8;             // valores de referência
      const T = 273.15 + (ectC - 10);          // ~ admissão ≈ ECT-10°C
      const R = 287;                           // J/(kg·K)
      const mafKgPerS = (VE * (map * 1000) * (Vd_L / 1000) * (rpm / 2)) / (60 * R * T);
      const maf = mafKgPerS * 1000;            // g/s
      const e = Number.isFinite(p["0152"]) ? Math.max(0, Math.min(100, p["0152"])) / 100 : 0;
      const afr = 14.7 * (1 - e) + 9.0 * e;
      const rho = 745 * (1 - e) + 789 * e;
      return (maf * 3600) / (afr * rho);
    },
  },
  {
    key: "kmpl_inst",
    label: "km/L Instantâneo",
    shortLabel: "km/L",
    unit: "km/L",
    icon: Droplets, color: "#10b981", category: "consumption",
    powertrains: ["ICE","HEV","PHEV"],
    source: "derived", derivedFrom: "live",
    requiresPids: ["010D","015E"],
    confidence: "±5%",
    description: "Eficiência instantânea (velocidade ÷ vazão de combustível).",
    formula: "km/L = velocidade(km/h) ÷ vazão(L/h). Usa PID 015E (Fuel Rate SAE) quando disponível. Em parado (v=0) o valor não é definido.",
    computeLive: (p) => {
      const v = p["010D"], lph = p["015E"];
      if (!Number.isFinite(v) || !Number.isFinite(lph) || v < 3 || lph <= 0) return null;
      return v / lph;
    },
  },
  {
    key: "engine_torque_nm",
    label: "Torque Real (Nm)",
    shortLabel: "Nm",
    unit: "Nm",
    icon: TrendingUp, color: "#a78bfa", category: "performance",
    powertrains: ["ICE","HEV","PHEV"],
    source: "derived", derivedFrom: "live",
    requiresPids: ["0162","0163"],
    confidence: "±5%",
    description: "Torque entregue em Nm a partir do % real × torque de referência.",
    formula: "Nm = (PID 0162 ÷ 100) × PID 0163 (Engine Reference Torque). Ambos definidos em SAE J1979.",
    computeLive: (p) => {
      const pct = p["0162"], ref = p["0163"];
      if (!Number.isFinite(pct) || !Number.isFinite(ref)) return null;
      return (pct / 100) * ref;
    },
  },
  {
    key: "engine_power_kw",
    label: "Potência Estimada",
    shortLabel: "kW",
    unit: "kW",
    icon: Zap, color: "#f43f5e", category: "performance",
    powertrains: ["ICE","HEV","PHEV"],
    source: "derived", derivedFrom: "live",
    requiresPids: ["010C","0162","0163"],
    confidence: "±10%",
    description: "Potência mecânica do motor (kW) por RPM × Torque.",
    formula: "kW = (RPM × Nm × 2π) ÷ 60.000. Onde Nm vem de (PID 0162/100)×PID 0163. Fonte: definição física de potência rotacional.",
    computeLive: (p) => {
      const rpm = p["010C"], pct = p["0162"], ref = p["0163"];
      if (![rpm, pct, ref].every(Number.isFinite) || rpm <= 0) return null;
      const nm = (pct / 100) * ref;
      return (rpm * nm * 2 * Math.PI) / 60000;
    },
  },
];

export function getMetric(key: string): MetricDef | undefined {
  return METRICS_CATALOG.find((m) => m.key === key);
}

export function metricsForPowertrain(pt: Powertrain): MetricDef[] {
  return METRICS_CATALOG.filter((m) => !m.powertrains || m.powertrains.includes(pt));
}

// Layout padrão sugerido por tipo de tração (até o usuário customizar)
export function defaultOverviewCards(pt: Powertrain): string[] {
  if (pt === "BEV") return ["soc", "soh", "battery_temp", "range_estimated", "ev_consumption", "regen_energy"];
  if (pt === "PHEV") return ["soc", "fuel_level", "soh", "ev_consumption", "fuel_consumption", "engine_temp"];
  if (pt === "HEV") return ["fuel_level", "soc", "fuel_consumption", "engine_temp", "regen_energy", "soh"];
  return ["fuel_level", "fuel_consumption", "engine_temp", "rpm", "health_score", "dtc_count"];
}
