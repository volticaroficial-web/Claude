// =============================================================================
// Laboratório OBD — Descobridor de PIDs Mode 22.
// -----------------------------------------------------------------------------
// REGRAS (mem://constraints/obd-seriousness):
//   - Somente leitura (Mode 22 UDS).
//   - Nenhum dado fabricado: PID sem resposta = não aparece no resultado.
//   - Bytes crus sempre preservados.
//   - Pacing adaptativo para não travar barramento.
// =============================================================================
import type { Elm327Connection } from "@/lib/obd/elm327";

export type LabBlock = "F1" | "F4" | "01" | "02" | "D0";

export const DEFAULT_BLOCKS: LabBlock[] = ["F1", "F4", "01", "02", "D0"];

export type LabDiscovery = {
  didHex: string;          // ex. "F1A3"
  ecuHeader: string;       // ex. "7E0"
  responseRaw: string;     // bytes do payload em hex compacto, ex. "1A2B3C"
  responseBytes: number[]; // bytes decodificados
  responseLength: number;  // tamanho útil
  valueObserved: number | null; // uint big-endian (até 4 primeiros bytes), só para correlação
  observedAt: number;
};

export type LabProgress = {
  totalDids: number;
  testedDids: number;
  respondedDids: number;
  currentDid: string;
  currentHeader: string;
  timeoutsInARow: number;
  pacingMs: number;
};

export type LabScanOptions = {
  conn: Elm327Connection;
  blocks?: LabBlock[];
  /** Lista de headers para varrer. Default: ["7E0","7E1","7E2","7E4","7E5"]. */
  headers?: string[];
  /** Timeout por DID (ms). Default 280. */
  perDidTimeoutMs?: number;
  /** Intervalo entre requests (ms). Adapta sozinho se houver timeouts. */
  pacingMs?: number;
  signal?: AbortSignal;
  onProgress?: (p: LabProgress) => void;
  onDiscovery?: (d: LabDiscovery) => void;
};

const DEFAULT_HEADERS = ["7E0", "7E1", "7E2", "7E4", "7E5"];

function bytesToUintBE(bytes: number[]): number | null {
  if (!bytes.length) return null;
  const slice = bytes.slice(0, 4);
  let v = 0;
  for (const b of slice) v = (v << 8) | (b & 0xff);
  return v >>> 0;
}

function bytesToHex(bytes: number[]): string {
  return bytes.map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join("");
}

/**
 * Varre os blocos solicitados em cada header. Retorna apenas os DIDs que
 * realmente responderam com payload > 0 bytes.
 */
export async function scanMode22(opts: LabScanOptions): Promise<LabDiscovery[]> {
  const blocks = opts.blocks ?? DEFAULT_BLOCKS;
  const headers = opts.headers ?? DEFAULT_HEADERS;
  const perDidTimeoutMs = opts.perDidTimeoutMs ?? 280;

  const totalDids = blocks.length * 256 * headers.length;
  let testedDids = 0;
  let respondedDids = 0;
  let timeoutsInARow = 0;
  let pacingMs = opts.pacingMs ?? 40;
  const discoveries: LabDiscovery[] = [];

  for (const header of headers) {
    for (const block of blocks) {
      for (let i = 0; i < 256; i++) {
        if (opts.signal?.aborted) return discoveries;

        const didHex = `${block}${i.toString(16).padStart(2, "0").toUpperCase()}`;
        const cmd = `22${didHex}`;

        opts.onProgress?.({
          totalDids, testedDids, respondedDids,
          currentDid: didHex, currentHeader: header,
          timeoutsInARow, pacingMs,
        });

        let r;
        try {
          r = await opts.conn.readMode22(cmd, { header, timeoutMs: perDidTimeoutMs });
        } catch {
          testedDids++;
          timeoutsInARow++;
          if (timeoutsInARow >= 5) pacingMs = Math.min(pacingMs + 30, 200);
          continue;
        }

        testedDids++;

        if (r.notAvailable || r.bytes.length === 0) {
          timeoutsInARow++;
          if (timeoutsInARow >= 5) pacingMs = Math.min(pacingMs + 30, 200);
        } else {
          timeoutsInARow = 0;
          if (pacingMs > 40) pacingMs = Math.max(pacingMs - 10, 40);
          const d: LabDiscovery = {
            didHex,
            ecuHeader: header,
            responseRaw: bytesToHex(r.bytes),
            responseBytes: r.bytes,
            responseLength: r.bytes.length,
            valueObserved: bytesToUintBE(r.bytes),
            observedAt: Date.now(),
          };
          discoveries.push(d);
          respondedDids++;
          opts.onDiscovery?.(d);
        }

        // Pacing
        if (pacingMs > 0) await new Promise((res) => setTimeout(res, pacingMs));
      }
    }
  }

  return discoveries;
}

/** Marca/modelo cujo Laboratório está liberado (catálogo zerado). */
export const LAB_ALLOWED_BRANDS: ReadonlySet<string> = new Set([
  "byd", "gwm", "haval", "chery", "jac", "geely", "zeekr",
  "leapmotor", "xpeng", "nio", "lynk", "mg", "omoda", "jaecoo",
  "great wall", "ora",
]);

/** Marca já tem catálogo validado → bloqueada no Laboratório. */
export const LAB_BLOCKED_BRANDS: ReadonlySet<string> = new Set([
  "tesla", "hyundai", "kia", "bmw", "vw", "volkswagen",
  "audi", "porsche", "nissan", "skoda", "seat",
]);

export function isLabBrandAllowed(brand: string | null | undefined): boolean {
  if (!brand) return false;
  const b = brand.toLowerCase().trim();
  if (LAB_BLOCKED_BRANDS.has(b)) return false;
  return LAB_ALLOWED_BRANDS.has(b);
}
