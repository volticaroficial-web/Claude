// Conversão pura de postos da API pública do carregados.com.br para charging_stations.
// A API não expõe coordenadas: elas vêm de geocodificação do endereço (feita fora daqui).
// Nunca inventa valores: posto sem potência informada é descartado.

export type CarregadosConnector = { connector?: number; name?: string; count?: number; maxPowerKw?: number | null };
export type CarregadosStation = {
  id: number;
  name: string;
  url?: string;
  city?: string;
  state?: string;
  address?: string;
  status?: { kind?: string };
  stationType?: { isPublic?: boolean; isUnderRepair?: boolean };
  averagePowerKw?: number | null;
  connectorSummary?: CarregadosConnector[];
};

export function stateCode(raw: string | undefined): string {
  const m = (raw || "").match(/\(([a-z]{2})\)/i);
  return m?.[1] ? m[1].toUpperCase() : "BR";
}

export function titleCase(s: string): string {
  return s.toLocaleLowerCase("pt-BR").replace(/(^|[\s-])(\S)/g, (_, a: string, b: string) => a + b.toLocaleUpperCase("pt-BR"));
}

export function normConnector(names: string[]): string {
  const all = names.join(" ").toLowerCase();
  if (all.includes("ccs")) return "CCS2";
  if (all.includes("chademo")) return "CHAdeMO";
  if (all.includes("tipo 2") || all.includes("type 2") || all.includes("mennekes")) return "Tipo 2";
  if (all.includes("j-1772") || all.includes("j1772") || all.includes("tipo 1") || all.includes("type 1")) return "Tipo 1";
  if (all.includes("gb/t") || all.includes("gbt")) return "GB/T";
  if (all.includes("tesla")) return "Tesla";
  return names[0] || "Outro";
}

export function maxPowerKw(s: CarregadosStation): number | null {
  const vals = (s.connectorSummary || []).map((c) => Number(c.maxPowerKw) || 0);
  const m = Math.max(0, ...vals, Number(s.averagePowerKw) || 0);
  return m > 0 ? Math.round(m * 10) / 10 : null;
}

export function mapStatus(kind: string | undefined, underRepair?: boolean): string {
  if (underRepair) return "maintenance";
  if (kind === "broken" || kind === "not_working") return "maintenance";
  return "available";
}

export function toStationRow(s: CarregadosStation, coords: { lat: number; lng: number }) {
  const power = maxPowerKw(s);
  if (power === null || !s.address) return null;
  return {
    name: s.name.slice(0, 200),
    address: s.address.slice(0, 300),
    city: titleCase(s.city || "Não informada").slice(0, 100),
    state: stateCode(s.state),
    lat: coords.lat,
    lng: coords.lng,
    power_kw: power,
    connector_type: normConnector((s.connectorSummary || []).map((c) => c.name || "")),
    price_type: "desconhecido",
    status: mapStatus(s.status?.kind, s.stationType?.isUnderRepair),
    is_verified: false,
    is_public: s.stationType?.isPublic !== false,
    submitted_by_type: "system",
    source: "carregados",
    external_id: String(s.id),
    last_synced_at: new Date().toISOString(),
  };
}

/** Distância em metros (haversine). */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const DEDUP_RADIUS_M = 40;
