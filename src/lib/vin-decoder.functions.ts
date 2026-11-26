import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { decodeVinLocal, isLikelyValidVin, type VinDecoded } from "./vin-decoder";

/**
 * Decodifica VIN com cache permanente.
 *
 * Ordem de resolução:
 *  1) Cache em `vin_lookups` (1 chamada paga por VIN no projeto inteiro).
 *  2) ConsultarPlaca v2 `consultarChassi` (oficial Brasil; cobra crédito).
 *  3) NHTSA vPIC (grátis; bom para importados).
 *  4) Parser local ISO 3779 (sempre roda como base).
 *
 * O cache armazena qualquer resultado bem-sucedido, então o usuário paga
 * 1x por VIN e depois sempre lê do banco.
 */
export const decodeVin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { vin: string }) => {
    if (!data?.vin || typeof data.vin !== "string") throw new Error("VIN obrigatório");
    return { vin: data.vin.trim().toUpperCase() };
  })
  .handler(async ({ data }): Promise<VinDecoded> => {
    const vin = data.vin;
    const local = decodeVinLocal(vin);
    if (!isLikelyValidVin(vin)) return local;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1) cache
    const { data: cached } = await supabaseAdmin
      .from("vin_lookups")
      .select("*")
      .eq("vin", vin)
      .maybeSingle();
    if (cached) return rowToDecoded(cached, local);

    // 2) ConsultarPlaca (oficial Brasil)
    const cp = await callConsultarChassi(vin);
    if (cp) {
      const decoded = mergeConsultarPlaca(local, cp);
      await persistCache(supabaseAdmin, decoded, cp);
      return decoded;
    }

    // 3) NHTSA fallback
    const nhtsa = await callNhtsa(vin);
    if (nhtsa) {
      const decoded: VinDecoded = {
        vin,
        valid: true,
        country: local.country ?? nhtsa.country ?? null,
        make: local.make ?? nhtsa.make ?? null,
        model: nhtsa.model ?? null,
        year: local.year ?? nhtsa.year ?? null,
        source: local.make ? "hybrid" : "nhtsa",
        notes: nhtsa.notes ?? null,
      };
      await persistCache(supabaseAdmin, decoded, null);
      return decoded;
    }

    // 4) só local (não cacheia — talvez no futuro APIs novas resolvam)
    return local;
  });

// ---------- ConsultarPlaca ----------

type ConsultarChassiPayload = {
  dados?: {
    informacoes_veiculo?: {
      dados_veiculo?: Record<string, any>;
      dados_tecnicos?: Record<string, any>;
    };
  };
};

async function callConsultarChassi(vin: string): Promise<ConsultarChassiPayload | null> {
  const user = process.env.CONSULTAR_PLACA_USER;
  const key = process.env.CONSULTAR_PLACA_KEY;
  if (!user || !key) return null;
  try {
    const auth = "Basic " + Buffer.from(`${user}:${key}`).toString("base64");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(
      `https://api.consultarplaca.com.br/v2/consultarChassi?chassi=${encodeURIComponent(vin)}`,
      { headers: { Authorization: auth, Accept: "application/json" }, signal: controller.signal },
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json: any = await res.json().catch(() => null);
    if (!json || json.status === "erro" || !json?.dados?.informacoes_veiculo) return null;
    return json as ConsultarChassiPayload;
  } catch {
    return null;
  }
}

function mergeConsultarPlaca(local: VinDecoded, cp: ConsultarChassiPayload): VinDecoded {
  const dv = cp.dados?.informacoes_veiculo?.dados_veiculo ?? {};
  const dt = cp.dados?.informacoes_veiculo?.dados_tecnicos ?? {};
  // ConsultarPlaca devolve "FIT LX CVT" como modelo único. Tentamos separar.
  const fullModel = clean(dv.modelo);
  const { model, version } = splitModelVersion(fullModel);
  return {
    vin: local.vin,
    valid: true,
    country: local.country ?? mapProcedencia(clean(dv.procedencia)),
    make: titleCase(clean(dv.marca)) ?? local.make,
    model,
    version,
    year: parseIntOrNull(dv.ano_modelo) ?? local.year,
    yearFab: parseIntOrNull(dv.ano_fabricacao ?? dv.ano_frabricacao),
    plate: clean(dv.placa),
    color: titleCase(clean(dv.cor)),
    fuel: clean(dv.combustivel),
    engineNumber: clean(dt.numero_motor),
    displacementCc: parseIntOrNull(dt.cilindradas),
    powerHp: parseIntOrNull(dt.potencia),
    city: titleCase(clean(dv.municipio)),
    uf: clean(dv.uf_municipio),
    source: "consultarplaca",
    notes: null,
  };
}

// ---------- NHTSA ----------

async function callNhtsa(
  vin: string,
): Promise<{ make: string | null; model: string | null; year: number | null; country: string | null; notes: string | null } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/${encodeURIComponent(vin)}?format=json`,
      { signal: controller.signal },
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json: any = await res.json();
    const r = json?.Results?.[0];
    if (!r) return null;
    const make = clean(r.Make);
    const model = clean(r.Model);
    const year = parseIntOrNull(r.ModelYear);
    if (!make && !model && !year) return null;
    return { make, model, year, country: clean(r.PlantCountry), notes: clean(r.ErrorText) };
  } catch {
    return null;
  }
}

// ---------- cache ----------

async function persistCache(
  admin: any,
  decoded: VinDecoded,
  raw: ConsultarChassiPayload | null,
): Promise<void> {
  try {
    await admin.from("vin_lookups").upsert(
      {
        vin: decoded.vin,
        source: decoded.source,
        make: decoded.make,
        model: decoded.model,
        version: decoded.version ?? null,
        year_model: decoded.year,
        year_fab: decoded.yearFab ?? null,
        color: decoded.color ?? null,
        fuel: decoded.fuel ?? null,
        plate: decoded.plate ?? null,
        engine_number: decoded.engineNumber ?? null,
        displacement_cc: decoded.displacementCc ?? null,
        power_hp: decoded.powerHp ?? null,
        city: decoded.city ?? null,
        uf: decoded.uf ?? null,
        country: decoded.country,
        raw: raw ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "vin" },
    );
  } catch {
    // cache best-effort — nunca quebra o fluxo
  }
}

function rowToDecoded(row: any, local: VinDecoded): VinDecoded {
  return {
    vin: row.vin,
    valid: true,
    country: row.country ?? local.country,
    make: row.make ?? local.make,
    model: row.model,
    version: row.version,
    year: row.year_model ?? local.year,
    yearFab: row.year_fab,
    plate: row.plate,
    color: row.color,
    fuel: row.fuel,
    engineNumber: row.engine_number,
    displacementCc: row.displacement_cc,
    powerHp: row.power_hp,
    city: row.city,
    uf: row.uf,
    source: row.source as VinDecoded["source"],
    notes: null,
  };
}

// ---------- helpers ----------

function clean(v: any): string | null {
  if (v == null) return null;
  const t = String(v).trim();
  if (!t || t === "Not Applicable" || t === "0" || t.toLowerCase() === "null") return null;
  return t;
}

function parseIntOrNull(v: any): number | null {
  const c = clean(v);
  if (!c) return null;
  const n = parseInt(c, 10);
  return Number.isFinite(n) ? n : null;
}

function titleCase(v: string | null): string | null {
  if (!v) return null;
  return v
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join(" ");
}

function mapProcedencia(p: string | null): string | null {
  if (!p) return null;
  if (/nacional/i.test(p)) return "Brasil";
  if (/import/i.test(p)) return "Importado";
  return p;
}

/**
 * ConsultarPlaca devolve modelo+versão como string única, ex.:
 *  - "FIT LX CVT" → model="Fit", version="LX CVT"
 *  - "CIVIC EXL 2.0" → model="Civic", version="EXL 2.0"
 *  - "ONIX 1.0" → model="Onix", version="1.0"
 *
 * Heurística: primeira palavra = modelo; resto = versão. Pra modelos
 * compostos (ex.: "COROLLA CROSS"), a segunda palavra entra no modelo
 * quando for um sufixo comum.
 */
const COMPOUND_SUFFIXES = new Set(["CROSS", "PLUS", "SPORT", "ECO", "MAX", "GT"]);

function splitModelVersion(full: string | null): { model: string | null; version: string | null } {
  if (!full) return { model: null, version: null };
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return { model: titleCase(parts[0]), version: null };
  const second = parts[1].toUpperCase();
  const modelTokens = COMPOUND_SUFFIXES.has(second) ? parts.slice(0, 2) : parts.slice(0, 1);
  const versionTokens = parts.slice(modelTokens.length);
  return {
    model: titleCase(modelTokens.join(" ")),
    version: versionTokens.length ? versionTokens.join(" ").toUpperCase() : null,
  };
}
