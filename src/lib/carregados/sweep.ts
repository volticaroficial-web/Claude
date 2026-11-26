// Varredura contínua do carregados.com.br por áreas do mapa (pura, testada).
// A API só entrega os 100 primeiros resultados de cada busca: áreas com mais
// postos são divididas em 4 até caberem, para nenhum posto ficar de fora.
import type { CarregadosStation } from "./import";

export type Tile = { north: number; south: number; east: number; west: number };
export const BRAZIL: Tile = { north: 5.4, south: -34, east: -34.6, west: -74 };
export const TILE_DEG = 1.5; // limite do site por área do mapa
export const MAX_RESULTS = 100;
export const MIN_TILE_DEG = 0.02;
export const DAILY_IMPORT = 25;

const r4 = (n: number) => Math.round(n * 10000) / 10000;

export function initialTiles(area: Tile = BRAZIL, step = TILE_DEG): Tile[] {
  const out: Tile[] = [];
  for (let s = area.south; s < area.north; s += step)
    for (let w = area.west; w < area.east; w += step)
      out.push({ south: r4(s), north: r4(Math.min(s + step, area.north)), west: r4(w), east: r4(Math.min(w + step, area.east)) });
  return out;
}

export function needsSplit(t: Tile, total: number): boolean {
  return total > MAX_RESULTS && t.north - t.south > MIN_TILE_DEG && t.east - t.west > MIN_TILE_DEG;
}

export function splitTile(t: Tile): Tile[] {
  const mLat = r4((t.north + t.south) / 2), mLng = r4((t.east + t.west) / 2);
  return [
    { north: t.north, south: mLat, west: t.west, east: mLng },
    { north: t.north, south: mLat, west: mLng, east: t.east },
    { north: mLat, south: t.south, west: t.west, east: mLng },
    { north: mLat, south: t.south, west: mLng, east: t.east },
  ];
}

/** Converte o detalhe (/api/public/stations/{id}) para o formato do conversor. */
export function fromDetail(d: Record<string, any> | null | undefined): (CarregadosStation & { country?: string }) | null {
  const s = d?.["station"];
  if (!s || typeof s.id !== "number" || !s.name) return null;
  return {
    id: s.id, name: s.name, url: s.url, country: s.country, city: s.city, state: s.state, address: s.address,
    status: s.status, stationType: s.stationType,
    averagePowerKw: s.charging?.averagePowerKw ?? null,
    connectorSummary: s.charging?.connectorSummary ?? [],
  };
}

export function isBrazil(country: string | undefined): boolean {
  return (country ?? "brasil").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().startsWith("bra");
}
