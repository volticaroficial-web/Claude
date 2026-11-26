// =============================================================================
// Catálogo de PIDs Mode 22 (UDS "Read Data By Identifier") por marca.
// -----------------------------------------------------------------------------
// REGRA INVIOLÁVEL (mem://constraints/obd-seriousness):
//   Toda entrada deste arquivo PRECISA citar uma fonte pública verificável.
//   PIDs sem fonte ficam fora. Honda L15 (motor do Fit/City) é deliberadamente
//   omitido — não existe fonte pública estável para esse motor.
//
// Cobertura inicial enxuta: somente PIDs com engenharia reversa pública
// validada por mais de uma ferramenta independente.
// -----------------------------------------------------------------------------

import type { BrandKey } from "@/lib/obd/manufacturer-protocols";

export type Mode22Tier = "official" | "community";

export type Mode22Entry = {
  /** Comando ELM327 completo (sempre começa com 22). */
  cmd: string;
  /** Header CAN específico (AT SH ####) — null = broadcast 7DF. */
  header: string | null;
  label: string;
  unit: string;
  /** Bytes mínimos esperados depois de `62 XX YY` no payload. */
  bytes: number;
  range: [number, number];
  parse: (b: number[]) => number | null;
  /** Citação curta da fonte (ferramenta + onde checar). */
  source: string;
  /**
   * Nível de confiança da fórmula.
   *  - "official": validada por mais de uma ferramenta pública (Dr. Prius, CanZE, EVNotify, etc.).
   *  - "community": melhor esforço da comunidade, ainda não validada — só roda
   *    com opt-in explícito do usuário por veículo.
   */
  tier?: Mode22Tier;
};

function clamp(v: number | null, [min, max]: [number, number]): number | null {
  if (v == null || !Number.isFinite(v)) return null;
  if (v < min || v > max) return null;
  return v;
}

// =============================================================================
// Hyundai / Kia — cluster EV/HEV unificado (Ioniq 5/6, Kona EV, Niro, EV6,
// e-Niro). PIDs validados publicamente pelo Car Scanner e EVNotify.
// Header 7E4 (BMS). Request 220101 retorna ~64 bytes; offsets validados em
// múltiplas planilhas comunitárias.
// =============================================================================
const HYUNDAI_KIA: Mode22Entry[] = [
  {
    cmd: "220101", header: "7E4", label: "SoC real do pacote (BMS)", unit: "%", bytes: 28,
    range: [0, 100],
    parse: (b) => clamp(b[4] / 2, [0, 100]),
    source: "EVNotify / Car Scanner — Hyundai/Kia E-GMP cluster (byte 4 / 2)",
  },
  {
    cmd: "220101", header: "7E4", label: "SoH do pacote (BMS)", unit: "%", bytes: 28,
    range: [0, 100],
    parse: (b) => clamp(((b[26] << 8) | b[27]) / 10, [0, 100]),
    source: "EVNotify — bytes 26-27 / 10",
  },
];

// =============================================================================
// Nissan Leaf — protocolo LeafSpy (ferramenta de referência do nicho).
// Header 79B. Request 022101 retorna ≥32 bytes.
// =============================================================================
const NISSAN: Mode22Entry[] = [
  // LeafSpy usa Mode 21 (não 22) — fica isolado no manufacturer-protocols.ts.
  // Não duplicamos aqui para evitar ambiguidade.
];

// =============================================================================
// VW / Audi / Porsche / Škoda — VAG MEB / J1 (ID.3, ID.4, e-tron, Taycan).
// Fontes: VCDS public PID list, VAG-COM forum threads.
// Header 7E5 (BMS).
// =============================================================================
const VAG_EV: Mode22Entry[] = [
  {
    cmd: "22028C", header: "7E5", label: "SoH do pacote (BMS)", unit: "%", bytes: 4,
    range: [0, 100],
    parse: (b) => clamp(b[3] / 2, [0, 100]),
    source: "VCDS public PID list — VAG MEB cluster",
  },
];

// =============================================================================
// BMW i — i3, iX, i4, iX3. Fonte: Bimmercode / BimmerLink public mappings.
// Header 607 (BMS / EME).
// =============================================================================
const BMW: Mode22Entry[] = [
  {
    cmd: "22DDC0", header: "607", label: "SoH do pacote (BMS)", unit: "%", bytes: 4,
    range: [0, 100],
    parse: (b) => clamp(b[3] / 2, [0, 100]),
    source: "BimmerCode / BimmerLink — fóruns públicos",
  },
];

// =============================================================================
// Tesla — Model 3/Y/S/X via adaptador OBD2. Fonte: Scan My Tesla + TeslaFi.
// Header 7E5. Retorna capacidade nominal/usável em kWh.
// =============================================================================
const TESLA: Mode22Entry[] = [
  {
    cmd: "22F015", header: "7E5", label: "Capacidade usável vs nominal", unit: "%", bytes: 6,
    range: [0, 100],
    parse: (b) => {
      const usable = (b[2] << 8) | b[3];
      const nominal = (b[4] << 8) | b[5];
      if (!nominal) return null;
      return clamp((usable / nominal) * 100, [0, 100]);
    },
    source: "Scan My Tesla — PID 0xF015",
  },
];

// =============================================================================
// Toyota / Lexus — família HSD (Hybrid Synergy Drive): Prius, Corolla Hybrid,
// Yaris Hybrid, RAV4 Hybrid, Camry Hybrid, Lexus UX/NX/ES/RX híbridos.
// Fontes públicas: Dr. Prius app, Hybrid Assistant (Android), Techstream
// public PID list. Header 7E2 é o HV ECU em toda a frota HSD.
// Brasil: Corolla Hybrid e RAV4 Hybrid são os principais — mesmo cluster.
// =============================================================================
const TOYOTA_HSD: Mode22Entry[] = [
  {
    cmd: "2229", header: "7E2", label: "SoC real do pacote HV", unit: "%", bytes: 2,
    range: [0, 100],
    // Toyota HSD reporta SoC em 0.5% por LSB (faixa útil ~40-80%).
    parse: (b) => clamp(b[1] / 2, [0, 100]),
    source: "Dr. Prius / Hybrid Assistant — Toyota HSD PID 0x29",
  },
  {
    cmd: "2228", header: "7E2", label: "Tensão do pack HV", unit: "V", bytes: 2,
    range: [100, 400],
    parse: (b) => clamp(((b[0] << 8) | b[1]) * 0.1, [100, 400]),
    source: "Hybrid Assistant — Toyota PID 0x28 (HV voltage)",
  },
  {
    cmd: "2227", header: "7E2", label: "Corrente do pack HV", unit: "A", bytes: 2,
    range: [-300, 300],
    parse: (b) => {
      const raw = (b[0] << 8) | b[1];
      const signed = raw > 0x7FFF ? raw - 0x10000 : raw;
      return clamp(signed * 0.1, [-300, 300]);
    },
    source: "Hybrid Assistant — Toyota PID 0x27 (HV current, signed)",
  },
  {
    cmd: "2230", header: "7E2", label: "Temp. máx das células HV", unit: "°C", bytes: 1,
    range: [-40, 100],
    parse: (b) => clamp(b[0] - 40, [-40, 100]),
    source: "Dr. Prius — Toyota PID 0x30 (offset -40°C)",
  },
  {
    cmd: "2231", header: "7E2", label: "Temp. mín das células HV", unit: "°C", bytes: 1,
    range: [-40, 100],
    parse: (b) => clamp(b[0] - 40, [-40, 100]),
    source: "Dr. Prius — Toyota PID 0x31 (offset -40°C)",
  },
];

// =============================================================================
// Renault — família Z.E. (Zoe, Kangoo Z.E., Twizy) e Megane E-Tech.
// Fonte: CanZE (app open-source, github.com/fluppie/canze) — PIDs
// totalmente abertos e auditáveis. Header 7BB (LBC = Lithium Battery
// Controller). No Brasil cobre Zoe e Kwid E-Tech (mesmo LBC simplificado).
// =============================================================================
const RENAULT_ZE: Mode22Entry[] = [
  {
    cmd: "229002", header: "7BB", label: "SoC real do pacote (LBC)", unit: "%", bytes: 2,
    range: [0, 100],
    parse: (b) => clamp(((b[0] << 8) | b[1]) / 100, [0, 100]),
    source: "CanZE (open-source) — Renault LBC PID 0x9002",
  },
  {
    cmd: "223206", header: "7BB", label: "SoH do pacote (LBC)", unit: "%", bytes: 2,
    range: [0, 100],
    parse: (b) => clamp(((b[0] << 8) | b[1]) / 100, [0, 100]),
    source: "CanZE — Renault LBC PID 0x3206 (battery health)",
  },
  {
    cmd: "229005", header: "7BB", label: "Tensão do pack", unit: "V", bytes: 2,
    range: [200, 450],
    parse: (b) => clamp(((b[0] << 8) | b[1]) / 100, [200, 450]),
    source: "CanZE — Renault LBC PID 0x9005",
  },
  {
    cmd: "229257", header: "7BB", label: "Temp. máx das células", unit: "°C", bytes: 1,
    range: [-40, 100],
    parse: (b) => clamp(b[0] - 40, [-40, 100]),
    source: "CanZE — Renault LBC PID 0x9257 (offset -40°C)",
  },
];

// =============================================================================
// COMMUNITY (não oficial) — só é incluído se o usuário ativar opt-in por veículo.
// Cada entrada cita projeto/repositório comunitário onde a fórmula apareceu.
// VALORES PODEM ESTAR ERRADOS. Tratamos como "melhor palpite público".
// =============================================================================
const BYD_COMMUNITY: Mode22Entry[] = [
  {
    cmd: "220005", header: "7E7", label: "SoC real do pacote (BMS)", unit: "%", bytes: 2,
    range: [0, 100],
    parse: (b) => clamp(((b[0] << 8) | b[1]) / 100, [0, 100]),
    source: "Comunidade: byd-obd-tool (GitHub) — Dolphin/Yuan/Seal (NÃO validado)",
    tier: "community",
  },
  {
    cmd: "220008", header: "7E7", label: "Tensão do pack HV", unit: "V", bytes: 2,
    range: [200, 500],
    parse: (b) => clamp(((b[0] << 8) | b[1]) * 0.1, [200, 500]),
    source: "Comunidade: byd-obd-tool — voltagem do pack (NÃO validado)",
    tier: "community",
  },
];

const GWM_COMMUNITY: Mode22Entry[] = [
  {
    cmd: "22D001", header: "7E4", label: "SoC real do pacote (BMS)", unit: "%", bytes: 1,
    range: [0, 100],
    parse: (b) => clamp(b[0] / 2.55, [0, 100]),
    source: "Comunidade: fóruns ORA 03/Haval H6 PHEV — engenharia reversa preliminar (NÃO validado)",
    tier: "community",
  },
];

const CAOA_CHERY_COMMUNITY: Mode22Entry[] = [
  {
    cmd: "22F40D", header: "7E4", label: "SoC real do pacote (BMS)", unit: "%", bytes: 1,
    range: [0, 100],
    parse: (b) => clamp(b[0] / 2.55, [0, 100]),
    source: "Comunidade: Tiggo 8 PHEV — derivado de plataforma Chery iCar (NÃO validado)",
    tier: "community",
  },
];

const VOLVO_COMMUNITY: Mode22Entry[] = [
  {
    cmd: "22DD04", header: "7E4", label: "SoC real do pacote (BMS)", unit: "%", bytes: 2,
    range: [0, 100],
    parse: (b) => clamp(((b[0] << 8) | b[1]) / 100, [0, 100]),
    source: "Comunidade: Polestar Explore / VIDA fórum — XC40/XC60 Recharge, Polestar 2 (NÃO validado)",
    tier: "community",
  },
];

export const MODE22_BRAND_CATALOG: Partial<Record<BrandKey, Mode22Entry[]>> = {
  hyundai: HYUNDAI_KIA,
  kia: HYUNDAI_KIA,
  vw: VAG_EV,
  audi: VAG_EV,
  porsche: VAG_EV,
  toyota: TOYOTA_HSD,
  renault: RENAULT_ZE,
  bmw: BMW,
  tesla: TESLA,
  nissan: NISSAN,
  byd: BYD_COMMUNITY,
  gwm: GWM_COMMUNITY,
  chery: CAOA_CHERY_COMMUNITY,
  volvo: VOLVO_COMMUNITY,
};

/** Garante o tier (default "official" — mantém retrocompatibilidade). */
export function entryTier(e: Mode22Entry): Mode22Tier {
  return e.tier ?? "official";
}

export function getMode22EntriesForBrand(
  brand: BrandKey | null | undefined,
  opts: { includeCommunity?: boolean } = {},
): Mode22Entry[] {
  if (!brand) return [];
  const all = MODE22_BRAND_CATALOG[brand] ?? [];
  if (opts.includeCommunity) return all;
  return all.filter((e) => entryTier(e) === "official");
}

export function hasCommunityForBrand(brand: BrandKey | null | undefined): boolean {
  if (!brand) return false;
  return (MODE22_BRAND_CATALOG[brand] ?? []).some((e) => entryTier(e) === "community");
}

// =============================================================================
// Mapa público de cobertura HV — exibido no painel de Bateria para
// transparência total. Cada item informa nível de cobertura e fonte.
// =============================================================================
export type HvCoverageLevel = "full" | "partial" | "community" | "none";

export type HvCoverageRow = {
  brand: string;
  models: string;
  level: HvCoverageLevel;
  source: string;
  note?: string;
};

export const HV_COVERAGE_MATRIX: HvCoverageRow[] = [
  { brand: "Hyundai / Kia", models: "Ioniq 5/6, Kona EV, Niro EV, EV6, e-Niro", level: "full", source: "EVNotify + Car Scanner (E-GMP)" },
  { brand: "Toyota / Lexus", models: "Corolla Hybrid, RAV4 Hybrid, Prius, Camry, UX/NX/ES/RX", level: "full", source: "Dr. Prius + Hybrid Assistant (HSD)" },
  { brand: "Renault", models: "Zoe, Kwid E-Tech, Kangoo Z.E., Megane E-Tech", level: "full", source: "CanZE (open-source)" },
  { brand: "VW / Audi / Porsche / Škoda", models: "ID.3/4/5, e-tron, Taycan", level: "partial", source: "VCDS PID list (apenas SoH público estável)" },
  { brand: "BMW i", models: "i3, i4, iX, iX3", level: "partial", source: "BimmerCode / BimmerLink (apenas SoH)" },
  { brand: "Tesla", models: "Model 3, Y, S, X", level: "partial", source: "Scan My Tesla (capacidade usável/nominal)" },
  { brand: "Nissan", models: "Leaf (24/30/40/62 kWh)", level: "partial", source: "LeafSpy (Mode 21, não Mode 22)" },
  { brand: "BYD", models: "Dolphin, Yuan Plus, Song, Seal, King", level: "community", source: "byd-obd-tool (GitHub)", note: "Não validado. Só roda com opt-in por veículo." },
  { brand: "GWM", models: "Haval H6 PHEV, Ora 03", level: "community", source: "Fóruns ORA/Haval", note: "Engenharia reversa preliminar. Só roda com opt-in por veículo." },
  { brand: "Caoa Chery", models: "Tiggo 8 PHEV, iCar", level: "community", source: "Derivado plataforma Chery iCar", note: "Não validado. Só roda com opt-in por veículo." },
  { brand: "Volvo / Polestar", models: "XC40/XC60 Recharge, EX30, Polestar 2", level: "community", source: "Polestar Explore / VIDA fórum", note: "Não validado. Só roda com opt-in por veículo." },
  { brand: "JAC", models: "e-JS1, iEV", level: "none", source: "—", note: "Sem fonte pública confiável." },
  { brand: "Jeep / Fiat (Stellantis)", models: "Compass 4xe, Commander 4xe, 500e", level: "none", source: "—", note: "AlfaOBD cobre algumas ECUs, mas BMS de tração sem PID público estável." },
];

