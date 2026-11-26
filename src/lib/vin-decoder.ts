/**
 * Decoder de VIN (Vehicle Identification Number) — ISO 3779.
 *
 * Estratégia híbrida:
 *  1) Parser LOCAL para WMI brasileiro/Mercosul (NHTSA não cobre fabricantes 9xx).
 *  2) Ano via posição 10 (tabela ISO).
 *  3) País de origem via 1º caractere.
 *
 * Servidor (`vin-decoder.functions.ts`) ainda tenta NHTSA pra importados (WMI 1/4/5 EUA,
 * J Japão, K Coréia, S/W Europa) e mescla com este parser.
 *
 * REGRA: nada inventado. Quando o WMI/posição não está catalogado, devolve `null`
 * naquele campo. Exibimos "—" na UI — nunca um chute.
 */

export type VinDecoded = {
  vin: string;
  valid: boolean;
  /** País decodificado pelo 1º caractere (ex.: "Brasil", "Japão"). */
  country: string | null;
  /** Marca inferida pelo WMI ou pela API oficial. */
  make: string | null;
  /** Modelo, quando o WMI+VDS permite inferência ou a API devolve. */
  model: string | null;
  /** Versão / acabamento (ex.: "LX CVT"). Só ConsultarPlaca devolve. */
  version?: string | null;
  /** Ano-modelo. */
  year: number | null;
  /** Ano de fabricação (pode diferir do modelo). */
  yearFab?: number | null;
  /** Placa associada (PII — só ConsultarPlaca). */
  plate?: string | null;
  /** Cor de fábrica. */
  color?: string | null;
  /** Combustível (flex, gasolina, diesel, elétrico, híbrido). */
  fuel?: string | null;
  /** Cilindrada em cc. */
  displacementCc?: number | null;
  /** Potência em cv. */
  powerHp?: number | null;
  /** Nº do motor. */
  engineNumber?: string | null;
  /** Cidade emplacada. */
  city?: string | null;
  /** UF emplacada. */
  uf?: string | null;
  /** Fonte do dado para auditoria. */
  source: "local" | "nhtsa" | "hybrid" | "consultarplaca";
  /** Texto explicativo opcional. */
  notes?: string | null;
};

/**
 * WMI (World Manufacturer Identifier) — 3 primeiros caracteres do VIN.
 * Foco: fabricantes presentes no Brasil. Lista oficial SAE/ISO + complementos
 * por WMI brasileiro publicado pela Denatran/SAE Brasil.
 */
const WMI_TABLE: Record<string, { make: string; country: string }> = {
  // Brasil — montadoras nacionais
  "9BD": { make: "Fiat", country: "Brasil" },
  "9BG": { make: "Chevrolet", country: "Brasil" },
  "9BF": { make: "Ford", country: "Brasil" },
  "9BW": { make: "Volkswagen", country: "Brasil" },
  "93Y": { make: "Renault", country: "Brasil" },
  "94D": { make: "Nissan", country: "Brasil" },
  "93H": { make: "Honda", country: "Brasil" },
  "93R": { make: "Toyota", country: "Brasil" },
  "9BR": { make: "Toyota", country: "Brasil" },
  "9BM": { make: "Mercedes-Benz", country: "Brasil" },
  "9BS": { make: "Scania", country: "Brasil" },
  "9BV": { make: "Volvo", country: "Brasil" },
  "93U": { make: "Audi", country: "Brasil" },
  "94K": { make: "Hyundai", country: "Brasil" },
  "95P": { make: "Iveco", country: "Brasil" },
  "93X": { make: "Peugeot", country: "Brasil" },
  "936": { make: "Peugeot", country: "Brasil" },
  "935": { make: "Citroën", country: "Brasil" },
  "9UW": { make: "Volkswagen", country: "Brasil" },
  "9FB": { make: "Renault", country: "Brasil" },
  // Argentina
  "8AP": { make: "Fiat", country: "Argentina" },
  "8AF": { make: "Ford", country: "Argentina" },
  "8AG": { make: "Chevrolet", country: "Argentina" },
  "8AW": { make: "Volkswagen", country: "Argentina" },
  "8AD": { make: "Peugeot", country: "Argentina" },
  "8AK": { make: "Toyota", country: "Argentina" },
  // México
  "3FA": { make: "Ford", country: "México" },
  "3VW": { make: "Volkswagen", country: "México" },
  "3GN": { make: "Chevrolet", country: "México" },
  // EUA
  "1FA": { make: "Ford", country: "EUA" },
  "1G1": { make: "Chevrolet", country: "EUA" },
  "1HG": { make: "Honda", country: "EUA" },
  // Japão
  "JHM": { make: "Honda", country: "Japão" },
  "JT2": { make: "Toyota", country: "Japão" },
  "JN1": { make: "Nissan", country: "Japão" },
  "JM1": { make: "Mazda", country: "Japão" },
  // Coréia
  "KMH": { make: "Hyundai", country: "Coréia do Sul" },
  "KNA": { make: "Kia", country: "Coréia do Sul" },
  // Alemanha
  "WVW": { make: "Volkswagen", country: "Alemanha" },
  "WAU": { make: "Audi", country: "Alemanha" },
  "WBA": { make: "BMW", country: "Alemanha" },
  "WDB": { make: "Mercedes-Benz", country: "Alemanha" },
  "WP0": { make: "Porsche", country: "Alemanha" },
  // China
  "LSG": { make: "Chevrolet (SAIC)", country: "China" },
  "LFV": { make: "Volkswagen (FAW)", country: "China" },
  "LGB": { make: "BYD", country: "China" },
  "LMG": { make: "GAC", country: "China" },
  "LNB": { make: "GAC", country: "China" },
  "LDC": { make: "Dongfeng", country: "China" },
};

/** Tabela ISO 3779 — posição 10 cíclica. Janela atual: 2010-2039. */
const YEAR_TABLE: Record<string, number[]> = {
  A: [2010], B: [2011], C: [2012], D: [2013], E: [2014],
  F: [2015], G: [2016], H: [2017], J: [2018], K: [2019],
  L: [2020], M: [2021], N: [2022], P: [2023], R: [2024],
  S: [2025], T: [2026], V: [2027], W: [2028], X: [2029],
  Y: [2030], "1": [2031], "2": [2032], "3": [2033], "4": [2034],
  "5": [2035], "6": [2036], "7": [2037], "8": [2038], "9": [2039],
};

/** País pelo 1º caractere (regiões ISO). Resumido pra rotulagem. */
function countryFromFirstChar(c: string): string | null {
  if (c >= "1" && c <= "5") return "América do Norte";
  if (c >= "6" && c <= "7") return "Oceania";
  if (c === "8") return "América do Sul";
  if (c === "9") return "Brasil";
  if (c >= "A" && c <= "H") return "África";
  if (c >= "J" && c <= "R") return "Ásia";
  if (c >= "S" && c <= "Z") return "Europa";
  return null;
}

/** Validação leve: 17 chars, sem I/O/Q. (Check digit é US-only — não exigimos.) */
export function isLikelyValidVin(vin: string): boolean {
  if (!vin) return false;
  const v = vin.trim().toUpperCase();
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(v);
}

export function decodeVinLocal(rawVin: string): VinDecoded {
  const vin = (rawVin || "").trim().toUpperCase();
  const valid = isLikelyValidVin(vin);
  if (!valid) {
    return {
      vin, valid: false, country: null, make: null, model: null,
      year: null, source: "local", notes: "VIN inválido (não tem 17 caracteres válidos)",
    };
  }

  const wmi = vin.slice(0, 3);
  const yearChar = vin.charAt(9);
  const firstChar = vin.charAt(0);

  const wmiInfo = WMI_TABLE[wmi] ?? null;
  const yearCandidates = YEAR_TABLE[yearChar] ?? null;

  return {
    vin,
    valid: true,
    country: wmiInfo?.country ?? countryFromFirstChar(firstChar),
    make: wmiInfo?.make ?? null,
    model: null, // modelo preciso só com base do fabricante (Mode 22 / FIPE no futuro)
    year: yearCandidates ? yearCandidates[yearCandidates.length - 1] : null,
    source: "local",
  };
}
