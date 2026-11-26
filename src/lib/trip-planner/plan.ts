import { estimateCharge } from "./charging";

export type PlanStop = { name: string; km: number; stationKw: number | null; compatible: boolean };
export type Leg = {
  toName: string;
  distanceKm: number;
  arrivePct: number;
  critical: boolean;
  charge?: { fromPct: number; toPct: number; minutes: number; addedKwh: number; estimated: boolean };
};
export type TripPlan = { legs: Leg[]; chargingMin: number; arrivalPct: number; safe: boolean; warnings: string[] };

/**
 * Monta etapas da viagem. kmPerPct = autonomia segura / 100 (já com estilo de direção).
 * Posto incompatível nunca recebe recarga; trecho que chega abaixo da reserva é crítico.
 */
export function buildTripPlan(p: {
  totalKm: number;
  startPct: number;
  reservePct: number;
  chargeToPct: number;
  kmPerPct: number;
  usableKwh: number;
  vehicleMaxKw: number | null;
  stops: PlanStop[];
  destName?: string;
}): TripPlan {
  const legs: Leg[] = [];
  const warnings: string[] = [];
  let soc = p.startPct;
  let prevKm = 0;
  let chargingMin = 0;
  const sorted = [...p.stops].sort((a, b) => a.km - b.km);
  for (const s of sorted) {
    const d = s.km - prevKm;
    soc -= d / p.kmPerPct;
    const leg: Leg = { toName: s.name, distanceKm: d, arrivePct: Math.round(soc), critical: soc < p.reservePct };
    if (!s.compatible) warnings.push(`${s.name} não é compatível com o seu veículo.`);
    else if (soc < p.chargeToPct) {
      const c = estimateCharge({ fromPct: Math.max(0, soc), toPct: p.chargeToPct, usableKwh: p.usableKwh, stationKw: s.stationKw, vehicleMaxKw: p.vehicleMaxKw });
      leg.charge = { fromPct: Math.round(Math.max(0, soc)), toPct: p.chargeToPct, minutes: c.minutes, addedKwh: c.addedKwh, estimated: c.estimated };
      chargingMin += c.minutes;
      soc = p.chargeToPct;
    }
    legs.push(leg);
    prevKm = s.km;
  }
  const last = p.totalKm - prevKm;
  soc -= last / p.kmPerPct;
  legs.push({ toName: p.destName ?? "Destino", distanceKm: last, arrivePct: Math.round(soc), critical: soc < p.reservePct });
  const critical = legs.filter((l) => l.critical);
  if (critical.length) warnings.push("Há trecho que chega abaixo da reserva de segurança. Adicione ou troque uma parada.");
  return { legs, chargingMin, arrivalPct: Math.round(soc), safe: critical.length === 0, warnings };
}
