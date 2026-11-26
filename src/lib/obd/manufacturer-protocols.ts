// =====================================================================
// Manufacturer-specific OBD2 protocols for real SoH (State of Health)
// Level 3 — proprietary UDS commands per brand, with public reverse-eng.
// =====================================================================
//
// IMPORTANT: Values here come from public reverse-engineering (LeafSpy,
// Car Scanner, Hyundai Bluelink scrapers, BimmerCode forums). Accuracy
// varies — see `reliability` on each brand entry.

export type BrandKey =
  | "nissan" | "hyundai" | "kia" | "tesla" | "bmw" | "renault"
  | "byd" | "gwm" | "chery" | "toyota" | "honda" | "vw" | "ford"
  | "fiat" | "chevrolet" | "peugeot" | "citroen" | "audi" | "mercedes"
  | "porsche" | "volvo" | "mitsubishi" | "subaru" | "mazda" | "jeep"
  | "ram" | "land-rover" | "jaguar" | "mini" | "smart" | "polestar"
  | "lucid" | "rivian" | "xpeng" | "nio" | "lynk" | "mg"
  | "generic";

export type DetectionSource = "garage" | "vin" | "polling" | "manual" | "estimated";

export type DetectionResult = {
  brand: BrandKey;
  brandLabel: string;
  model?: string;
  source: DetectionSource;
  /** 0..100 — how confident we are in the brand match itself */
  matchConfidence: number;
  /** 0..100 — how confident we are in the SoH reading specifically */
  sohConfidence: number;
  sohPercent: number | null;
  /** Human-readable note shown below the SoH value */
  note: string;
  /** "Real" reading from BMS vs estimated from 12V */
  isRealSoh: boolean;
  vin?: string | null;
};

export type BrandProtocol = {
  key: BrandKey;
  label: string;
  /** ELM327 header to switch to before sending the UDS command */
  header?: string;
  /** Raw UDS request (Mode 22 or 21) */
  request?: string;
  /** Parser: receives raw bytes and returns SoH percent (0-100) or null */
  parse?: (bytes: number[]) => number | null;
  /** Public reverse-engineering reliability */
  reliability: number; // 0..100
  /** Notes shown to power users */
  notes?: string;
};

// =====================================================================
// WMI → Brand (first 3 chars of VIN identify the manufacturer)
// Source: ISO 3779 + SAE J853 public assignments
// =====================================================================
const WMI_MAP: Array<{ pattern: RegExp; brand: BrandKey; label: string }> = [
  // Nissan
  { pattern: /^(1N4|3N1|JN1|JN8|SJN|MNT|94D)/, brand: "nissan", label: "Nissan" },
  // Tesla
  { pattern: /^(5YJ|7SA|LRW|SFZ)/, brand: "tesla", label: "Tesla" },
  // Hyundai
  { pattern: /^(KMH|KMF|5NP|KM8|9BH|MAL)/, brand: "hyundai", label: "Hyundai" },
  // Kia
  { pattern: /^(KNA|KND|5XX|3KP|U5Y|9BM)/, brand: "kia", label: "Kia" },
  // BMW
  { pattern: /^(WBA|WBS|WBY|5UX|4US|WBX)/, brand: "bmw", label: "BMW" },
  // Renault
  { pattern: /^(VF1|VF2|VF6|VF7|VNV|93Y|8A1)/, brand: "renault", label: "Renault" },
  // BYD (vários códigos chineses)
  { pattern: /^(LGX|LC0|L6T|LJV|LE4|LBE)/, brand: "byd", label: "BYD" },
  // GWM / Haval / Ora
  { pattern: /^(LGW|HGW|9BG)/, brand: "gwm", label: "GWM" },
  // Chery / Caoa Chery
  { pattern: /^(LVV|LFV|9BC)/, brand: "chery", label: "Chery" },
  // Toyota
  { pattern: /^(JTD|JTM|JTN|5TD|2T1|4T1|9BR|MR0)/, brand: "toyota", label: "Toyota" },
  // Honda
  { pattern: /^(JHM|1HG|2HG|5FN|93H|MRH)/, brand: "honda", label: "Honda" },
  // VW
  { pattern: /^(WVW|WV1|WV2|3VW|1VW|9BW|8AW)/, brand: "vw", label: "Volkswagen" },
  // Ford
  { pattern: /^(1FA|1FT|2FA|3FA|9BF|WF0)/, brand: "ford", label: "Ford" },
  // Fiat
  { pattern: /^(ZFA|9BD|8AP)/, brand: "fiat", label: "Fiat" },
  // Chevrolet/GM
  { pattern: /^(1G1|1GC|2G1|3G1|9BG|KL1)/, brand: "chevrolet", label: "Chevrolet" },
  // Peugeot
  { pattern: /^(VF3|8AD|936)/, brand: "peugeot", label: "Peugeot" },
  // Citroën
  { pattern: /^(VF7|8BC|935)/, brand: "citroen", label: "Citroën" },
  // Audi
  { pattern: /^(WAU|WA1|TRU)/, brand: "audi", label: "Audi" },
  // Mercedes
  { pattern: /^(WDB|WDC|WDD|WDF|4JG|55S|9BM)/, brand: "mercedes", label: "Mercedes-Benz" },
  // Porsche
  { pattern: /^(WP0|WP1)/, brand: "porsche", label: "Porsche" },
  // Volvo
  { pattern: /^(YV1|YV4|LVS)/, brand: "volvo", label: "Volvo" },
  // Mitsubishi
  { pattern: /^(JA3|4A3|MMB|93X)/, brand: "mitsubishi", label: "Mitsubishi" },
  // Mazda
  { pattern: /^(JM1|JM3|9BC)/, brand: "mazda", label: "Mazda" },
  // Jeep
  { pattern: /^(1J4|1J8|93P)/, brand: "jeep", label: "Jeep" },
  // Land Rover / Jaguar
  { pattern: /^(SAL|SAJ)/, brand: "land-rover", label: "Land Rover" },
  // Mini
  { pattern: /^(WMW)/, brand: "mini", label: "MINI" },
  // Polestar
  { pattern: /^(LPS|YS3)/, brand: "polestar", label: "Polestar" },
  // Rivian
  { pattern: /^(7FC)/, brand: "rivian", label: "Rivian" },
  // Lucid
  { pattern: /^(50E)/, brand: "lucid", label: "Lucid" },
  // XPeng
  { pattern: /^(LXE|LMX)/, brand: "xpeng", label: "XPeng" },
  // NIO
  { pattern: /^(LJN|LNI)/, brand: "nio", label: "NIO" },
  // MG / SAIC
  { pattern: /^(SDP|LSJ)/, brand: "mg", label: "MG" },
];

export function wmiToBrand(vin: string): { brand: BrandKey; label: string } | null {
  if (!vin || vin.length < 3) return null;
  const wmi = vin.slice(0, 3).toUpperCase();
  for (const entry of WMI_MAP) {
    if (entry.pattern.test(wmi)) return { brand: entry.brand, label: entry.label };
  }
  return null;
}

// =====================================================================
// Brand → Protocol (UDS commands for real SoH)
// =====================================================================
export const BRAND_PROTOCOLS: Record<BrandKey, BrandProtocol> = {
  nissan: {
    key: "nissan", label: "Nissan",
    header: "79B", request: "022101",
    parse: (b) => {
      // LeafSpy: SoH em byte 31-32, multiplicar por 0.01
      if (b.length < 32) return null;
      const raw = (b[30] << 8) | b[31];
      return Math.min(100, Math.max(0, raw / 100));
    },
    reliability: 95,
    notes: "Leitura validada por LeafSpy (24/30/40/62 kWh).",
  },
  hyundai: {
    key: "hyundai", label: "Hyundai",
    header: "7E4", request: "220101",
    parse: (b) => {
      if (b.length < 28) return null;
      const raw = (b[26] << 8) | b[27];
      return Math.min(100, Math.max(0, raw / 10));
    },
    reliability: 90,
    notes: "Funciona em Ioniq 5/6, Kona EV, Niro EV (cluster Hyundai-Kia).",
  },
  kia: {
    key: "kia", label: "Kia",
    header: "7E4", request: "220101",
    parse: (b) => {
      if (b.length < 28) return null;
      return Math.min(100, Math.max(0, ((b[26] << 8) | b[27]) / 10));
    },
    reliability: 90,
    notes: "Mesmo cluster da Hyundai (EV6, e-Niro, Soul EV).",
  },
  tesla: {
    key: "tesla", label: "Tesla",
    header: "7E5", request: "22F015",
    parse: (b) => {
      if (b.length < 6) return null;
      const usable = (b[2] << 8) | b[3];
      const nominal = (b[4] << 8) | b[5];
      if (!nominal) return null;
      return Math.min(100, Math.max(0, (usable / nominal) * 100));
    },
    reliability: 90,
    notes: "Model 3/Y/S/X — requer adaptador OBD2 (Tesla não tem porta padrão).",
  },
  bmw: {
    key: "bmw", label: "BMW",
    header: "607", request: "22DDC0",
    parse: (b) => {
      if (b.length < 4) return null;
      return Math.min(100, Math.max(0, b[3] / 2));
    },
    reliability: 85,
    notes: "i3, iX3, i4, iX — códigos validados em fóruns BimmerCode.",
  },
  renault: {
    key: "renault", label: "Renault",
    header: "7BB", request: "2161",
    parse: (b) => {
      if (b.length < 10) return null;
      return Math.min(100, Math.max(0, b[9] / 2));
    },
    reliability: 80,
    notes: "Zoe e Kangoo ZE — CanZE app é a referência pública.",
  },
  byd: {
    key: "byd", label: "BYD",
    header: "7E2", request: "22B002",
    parse: (b) => {
      if (b.length < 4) return null;
      const raw = (b[2] << 8) | b[3];
      return raw > 0 ? Math.min(100, Math.max(0, raw / 100)) : null;
    },
    reliability: 60,
    notes: "Dolphin/Yuan Plus/Seal — eng. reversa parcial, varia por ano.",
  },
  gwm: {
    key: "gwm", label: "GWM",
    reliability: 30,
    notes: "Haval H6 PHEV / Ora 03 — sem documentação pública confiável. Apenas estimativa.",
  },
  chery: {
    key: "chery", label: "Chery / Caoa Chery",
    reliability: 30,
    notes: "Tiggo 8 PHEV / Omoda 5 EV — sem documentação pública. Apenas estimativa.",
  },
  toyota: {
    key: "toyota", label: "Toyota",
    header: "7E2", request: "2181",
    parse: (b) => {
      if (b.length < 4) return null;
      return Math.min(100, Math.max(0, b[3] / 2 + 50));
    },
    reliability: 75,
    notes: "Prius/Corolla Hybrid/RAV4 PHEV — SoH do pacote HV.",
  },
  honda: {
    key: "honda", label: "Honda",
    reliability: 60,
    notes: "Civic/Accord Hybrid — leitura limitada; usa estimativa por tensão.",
  },
  vw: {
    key: "vw", label: "Volkswagen",
    header: "7E5", request: "22028C",
    parse: (b) => {
      if (b.length < 4) return null;
      return Math.min(100, Math.max(0, b[3] / 2));
    },
    reliability: 80,
    notes: "ID.3, ID.4, ID.Buzz, e-Golf — VAG group UDS.",
  },
  audi: {
    key: "audi", label: "Audi",
    header: "7E5", request: "22028C",
    parse: (b) => b.length >= 4 ? Math.min(100, Math.max(0, b[3] / 2)) : null,
    reliability: 80,
    notes: "e-tron / Q4 e-tron — cluster VAG idêntico ao VW ID.",
  },
  porsche: {
    key: "porsche", label: "Porsche",
    header: "7E5", request: "22028C",
    parse: (b) => b.length >= 4 ? Math.min(100, Math.max(0, b[3] / 2)) : null,
    reliability: 75,
    notes: "Taycan — usa cluster VAG (variante PPE).",
  },
  mercedes: {
    key: "mercedes", label: "Mercedes-Benz",
    header: "7E5", request: "22F1A0",
    parse: (b) => b.length >= 4 ? Math.min(100, Math.max(0, b[3])) : null,
    reliability: 70,
    notes: "EQA/EQB/EQS — leitura parcial via UDS.",
  },
  ford: {
    key: "ford", label: "Ford",
    header: "7E4", request: "224B49",
    parse: (b) => b.length >= 4 ? Math.min(100, Math.max(0, b[3] / 2)) : null,
    reliability: 70,
    notes: "Mach-E, F-150 Lightning — ForScan public mapping.",
  },
  volvo: {
    key: "volvo", label: "Volvo",
    reliability: 65,
    notes: "XC40 Recharge / C40 — usa plataforma Geely (similar a Polestar).",
  },
  polestar: {
    key: "polestar", label: "Polestar",
    reliability: 70,
    notes: "Polestar 2/3/4 — UDS Geely.",
  },
  fiat: { key: "fiat", label: "Fiat", reliability: 30, notes: "500e / Pulse Hybrid — sem cluster UDS público estável." },
  chevrolet: { key: "chevrolet", label: "Chevrolet", reliability: 60, notes: "Bolt EV — via OnStar UDS (limitado)." },
  peugeot: { key: "peugeot", label: "Peugeot", reliability: 65, notes: "e-208/e-2008 — Stellantis cluster." },
  citroen: { key: "citroen", label: "Citroën", reliability: 65, notes: "ë-C4 — Stellantis cluster (igual Peugeot)." },
  mitsubishi: { key: "mitsubishi", label: "Mitsubishi", reliability: 70, notes: "Outlander PHEV — EvBatMon app." },
  subaru: { key: "subaru", label: "Subaru", reliability: 40, notes: "Solterra (clone bZ4X)." },
  mazda: { key: "mazda", label: "Mazda", reliability: 50, notes: "MX-30 — leitura limitada." },
  jeep: { key: "jeep", label: "Jeep", reliability: 55, notes: "Wrangler 4xe / Compass PHEV — Stellantis." },
  ram: { key: "ram", label: "RAM", reliability: 30, notes: "Sem PHEV/EV no Brasil ainda." },
  "land-rover": { key: "land-rover", label: "Land Rover", reliability: 50, notes: "Range Rover PHEV." },
  jaguar: { key: "jaguar", label: "Jaguar", reliability: 65, notes: "I-Pace — UDS parcial." },
  mini: { key: "mini", label: "MINI", reliability: 75, notes: "Cooper SE — cluster BMW." },
  smart: { key: "smart", label: "smart", reliability: 60, notes: "EQ ForTwo — cluster Mercedes." },
  lucid: { key: "lucid", label: "Lucid", reliability: 40, notes: "Air — sem documentação pública." },
  rivian: { key: "rivian", label: "Rivian", reliability: 40, notes: "R1T/R1S — sem documentação pública." },
  xpeng: { key: "xpeng", label: "XPeng", reliability: 35, notes: "Sem documentação pública." },
  nio: { key: "nio", label: "NIO", reliability: 35, notes: "Sem documentação pública." },
  lynk: { key: "lynk", label: "Lynk & Co", reliability: 50, notes: "Plataforma Geely." },
  mg: { key: "mg", label: "MG", reliability: 55, notes: "ZS EV / MG4 — SAIC cluster, varia por mercado." },
  generic: { key: "generic", label: "Genérico", reliability: 30, notes: "Estimativa por tensão 12V do PID 0142." },
};

export const BRAND_LIST = (Object.values(BRAND_PROTOCOLS) as BrandProtocol[])
  .filter((b) => b.key !== "generic")
  .sort((a, b) => a.label.localeCompare(b.label));

export function brandFromText(text: string | null | undefined): BrandKey | null {
  if (!text) return null;
  const t = text.toLowerCase().trim();
  for (const b of Object.values(BRAND_PROTOCOLS)) {
    if (b.key === "generic") continue;
    if (t.includes(b.label.toLowerCase())) return b.key;
  }
  // Aliases comuns
  if (/\bvw\b|volks/.test(t)) return "vw";
  if (/\bmb\b|merc/.test(t)) return "mercedes";
  if (/caoa.*chery|chery/.test(t)) return "chery";
  if (/byd/.test(t)) return "byd";
  return null;
}

export function sohEstimateFrom12V(avgVoltage: number | null | undefined): number | null {
  if (!avgVoltage || avgVoltage <= 0) return null;
  // Estimativa simples 12V → SoH para combustão
  // 12.6V = 100%, 12.0V = 50%, 11.4V = 0%
  const pct = ((avgVoltage - 11.4) / (12.6 - 11.4)) * 100;
  return Math.min(100, Math.max(0, pct));
}
