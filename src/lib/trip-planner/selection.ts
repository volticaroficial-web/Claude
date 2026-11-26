import { buildTripPlan } from "./plan";

export function selectedSuggestions<T extends { station: { id: number }; routeKm: number }>(suggestions: T[], ids: number[]): T[] {
  const selected = new Set(ids);
  return suggestions.filter((s) => selected.has(s.station.id)).sort((a, b) => a.routeKm - b.routeKm);
}

/** Battery warnings stay visible but never block: the driver decides. */
export function canContinueTrip(confirmed: boolean, loading: boolean): boolean {
  return confirmed && !loading;
}

/** Estimated arrival % at a suggestion given the stops already chosen before it. */
export function estimateArrivalAt(km: number, startPct: number, kmPerPct: number, chosen: { routeKm: number; departPct: number }[]): number {
  const prev = chosen.filter((c) => c.routeKm < km).sort((a, b) => b.routeKm - a.routeKm)[0];
  const base = prev ? prev.departPct : startPct;
  return Math.round(base - (km - (prev?.routeKm ?? 0)) / kmPerPct);
}

export function compactVehicleList(count: number): boolean {
  return count > 2;
}

type LocatedStop = { lat: number; lng: number; name: string; powerKw: number | null };

// Project stops in travel order and scale to the road distance returned by Routes.
export function summarizeChosenStops(p: {
  polyline: [number, number][];
  distanceKm: number;
  stops: LocatedStop[];
  startPct: number;
  reservePct: number;
  chargeToPct: number;
  rangeKm: number;
  batteryKwh: number;
  vehicleMaxKw: number | null;
  destName: string;
}) {
  const distance = (a: [number, number], b: [number, number]) => {
    const rad = Math.PI / 180;
    const h = Math.sin((b[0] - a[0]) * rad / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  };
  const cumulative = [0];
  for (let i = 1; i < p.polyline.length; i++) {
    const a = p.polyline[i - 1], b = p.polyline[i];
    if (a && b) cumulative.push((cumulative[i - 1] ?? 0) + distance(a, b));
  }
  const total = cumulative.at(-1) ?? 0;
  let from = 0;
  const positions = p.stops.map((s) => {
    let best = Infinity, index = from;
    for (let i = from; i < p.polyline.length; i++) {
      const point = p.polyline[i];
      if (!point) continue;
      const d = distance(point, [s.lat, s.lng]);
      if (d < best) { best = d; index = i; }
    }
    from = index;
    return { name: s.name, km: total > 0 ? (cumulative[index] ?? 0) / total * p.distanceKm : 0, stationKw: s.powerKw, compatible: true };
  });
  const trip = buildTripPlan({
    totalKm: p.distanceKm, startPct: p.startPct, reservePct: p.reservePct,
    chargeToPct: p.chargeToPct, kmPerPct: p.rangeKm / 100,
    usableKwh: p.batteryKwh, vehicleMaxKw: p.vehicleMaxKw,
    stops: positions, destName: p.destName,
  });
  return { positions, trip };
}