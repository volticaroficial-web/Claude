// =====================================================================
// Cascading manufacturer detection — auto-first, manual fallback.
// =====================================================================
import {
  BRAND_PROTOCOLS, brandFromText, sohEstimateFrom12V, wmiToBrand,
  type BrandKey, type DetectionResult,
} from "./manufacturer-protocols";
import type { Elm327Connection } from "./elm327";

const CACHE_PREFIX = "volticar-soh-detect-";

export type DetectionCache = {
  vehicleId: number;
  brand: BrandKey;
  model?: string;
  source: DetectionResult["source"];
  matchConfidence: number;
  vin?: string | null;
  detectedAt: number;
};

export function readDetectionCache(vehicleId: number): DetectionCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${vehicleId}`);
    return raw ? (JSON.parse(raw) as DetectionCache) : null;
  } catch { return null; }
}

export function writeDetectionCache(c: DetectionCache) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(`${CACHE_PREFIX}${c.vehicleId}`, JSON.stringify(c)); } catch { /* ignore */ }
}

export function clearDetectionCache(vehicleId: number) {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(`${CACHE_PREFIX}${vehicleId}`); } catch { /* ignore */ }
}

export type DetectionHints = {
  vehicleId: number;
  brandText?: string | null;
  modelText?: string | null;
  /** Fallback voltage (PID 0142 average) for combustion SoH estimate */
  avgVoltage?: number | null;
  /** Existing simulated SoH (BMS panel default) used as last-resort fallback */
  fallbackSohPercent?: number | null;
};

// =====================================================================
// LEVEL 1: Garage data (zero polling, instant, 100% reliable when present)
// =====================================================================
export function detectFromGarage(hints: DetectionHints): DetectionResult | null {
  const brand = brandFromText(hints.brandText);
  if (!brand) return null;
  const proto = BRAND_PROTOCOLS[brand];
  return {
    brand,
    brandLabel: proto.label,
    model: hints.modelText ?? undefined,
    source: "garage",
    matchConfidence: 100,
    sohConfidence: proto.reliability,
    sohPercent: hints.fallbackSohPercent ?? sohEstimateFrom12V(hints.avgVoltage),
    note: proto.parse
      ? `Marca confirmada no cadastro. Aguardando leitura UDS do BMS.`
      : `Marca confirmada. ${proto.notes ?? ""}`,
    isRealSoh: false,
  };
}

// =====================================================================
// LEVEL 2: VIN-based (~95% reliable for known WMIs)
// =====================================================================
export async function detectFromVin(
  vin: string | null | undefined,
  hints: DetectionHints,
): Promise<DetectionResult | null> {
  if (!vin) return null;
  const match = wmiToBrand(vin);
  if (!match) return null;
  const proto = BRAND_PROTOCOLS[match.brand];
  return {
    brand: match.brand,
    brandLabel: match.label,
    source: "vin",
    matchConfidence: 92,
    sohConfidence: Math.round(proto.reliability * 0.95),
    sohPercent: hints.fallbackSohPercent ?? sohEstimateFrom12V(hints.avgVoltage),
    note: `Marca identificada pelo chassi (${vin.slice(0, 3)}).`,
    isRealSoh: false,
    vin,
  };
}

// =====================================================================
// LEVEL 3: Active polling — send UDS, see who responds.
// Whitelist por candidatos (não tenta tudo: muito lento + risco baixo de DTC).
// =====================================================================
export async function detectByPolling(
  conn: Elm327Connection,
  candidates: BrandKey[],
  hints: DetectionHints,
): Promise<DetectionResult | null> {
  for (const brand of candidates) {
    const proto = BRAND_PROTOCOLS[brand];
    if (!proto.header || !proto.request || !proto.parse) continue;
    try {
      await conn.sendRaw(`ATSH${proto.header}`);
      const raw = await conn.sendRaw(proto.request);
      const bytes = raw
        .replace(/[\r\n>]/g, " ").trim().split(/\s+/)
        .filter((t) => /^[0-9A-Fa-f]{2}$/.test(t))
        .map((t) => parseInt(t, 16));
      if (!bytes.length) continue;
      const soh = proto.parse(bytes);
      if (soh != null && soh > 30 && soh <= 100) {
        return {
          brand,
          brandLabel: proto.label,
          source: "polling",
          matchConfidence: 85,
          sohConfidence: proto.reliability,
          sohPercent: soh,
          note: `Resposta válida no header ${proto.header}.`,
          isRealSoh: true,
        };
      }
    } catch { /* try next brand */ }
  }
  return null;
}

// =====================================================================
// MAIN: cascade — garage → VIN → polling. Used by UI on mount.
// `conn` is optional (null when offline / demo).
// =====================================================================
export async function autoDetectManufacturer(
  hints: DetectionHints,
  conn: Elm327Connection | null = null,
): Promise<DetectionResult> {
  // Manual override has priority — checked separately by caller.

  // 1) Cache
  const cached = readDetectionCache(hints.vehicleId);
  if (cached && cached.source !== "estimated") {
    const proto = BRAND_PROTOCOLS[cached.brand];
    return {
      brand: cached.brand,
      brandLabel: proto.label,
      model: cached.model,
      source: cached.source,
      matchConfidence: cached.matchConfidence,
      sohConfidence: proto.reliability,
      sohPercent: hints.fallbackSohPercent ?? sohEstimateFrom12V(hints.avgVoltage),
      note: `Cache (${new Date(cached.detectedAt).toLocaleDateString("pt-BR")}).`,
      isRealSoh: false,
      vin: cached.vin ?? null,
    };
  }

  // 2) Garage
  const fromGarage = detectFromGarage(hints);
  if (fromGarage) {
    writeDetectionCache({
      vehicleId: hints.vehicleId,
      brand: fromGarage.brand,
      model: fromGarage.model,
      source: "garage",
      matchConfidence: 100,
      detectedAt: Date.now(),
    });
    return fromGarage;
  }

  // 3) VIN (requer conexão)
  if (conn) {
    try {
      const vin = await conn.readVin();
      if (vin) {
        const fromVin = await detectFromVin(vin, hints);
        if (fromVin) {
          writeDetectionCache({
            vehicleId: hints.vehicleId,
            brand: fromVin.brand,
            source: "vin",
            matchConfidence: fromVin.matchConfidence,
            vin,
            detectedAt: Date.now(),
          });
          return fromVin;
        }
      }
    } catch { /* ignore */ }

    // 4) Polling (whitelist: marcas comuns no Brasil)
    const candidates: BrandKey[] = ["byd", "nissan", "hyundai", "kia", "vw", "toyota", "bmw"];
    const fromPoll = await detectByPolling(conn, candidates, hints);
    if (fromPoll) {
      writeDetectionCache({
        vehicleId: hints.vehicleId,
        brand: fromPoll.brand,
        source: "polling",
        matchConfidence: fromPoll.matchConfidence,
        detectedAt: Date.now(),
      });
      return fromPoll;
    }
  }

  // 5) Fallback genérico
  return {
    brand: "generic",
    brandLabel: "Genérico",
    source: "estimated",
    matchConfidence: 0,
    sohConfidence: 30,
    sohPercent: hints.fallbackSohPercent ?? sohEstimateFrom12V(hints.avgVoltage),
    note: "Marca não identificada. Estimativa por tensão 12V — pode divergir.",
    isRealSoh: false,
  };
}

// =====================================================================
// Manual override
// =====================================================================
export function setManualBrand(
  vehicleId: number,
  brand: BrandKey,
  hints: DetectionHints,
): DetectionResult {
  const proto = BRAND_PROTOCOLS[brand];
  writeDetectionCache({
    vehicleId, brand,
    source: "manual",
    matchConfidence: 100,
    detectedAt: Date.now(),
  });
  return {
    brand,
    brandLabel: proto.label,
    source: "manual",
    matchConfidence: 100,
    sohConfidence: proto.reliability,
    sohPercent: hints.fallbackSohPercent ?? sohEstimateFrom12V(hints.avgVoltage),
    note: `Marca definida manualmente. ${proto.notes ?? ""}`,
    isRealSoh: false,
  };
}
