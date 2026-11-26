/**
 * Estimativa de tempo de recarga por curva em faixas (DC).
 * Sem curva do fabricante, usamos uma curva genérica conservadora:
 * até 50% potência plena, 50–80% cai para 60%, acima de 80% cai para 25%.
 * Sempre limitada pelo menor valor entre posto e veículo.
 */
export type ChargeEstimate = {
  minutes: number;
  addedKwh: number;
  effectiveKw: number;
  estimated: boolean; // true quando falta dado do veículo
};

const CHARGE_EFFICIENCY = 0.9;

export function curveFactor(soc: number): number {
  if (soc < 50) return 1;
  if (soc < 80) return 0.6;
  return 0.25;
}

export function estimateCharge(params: {
  fromPct: number;
  toPct: number;
  usableKwh: number;
  stationKw: number | null;
  vehicleMaxKw: number | null;
}): ChargeEstimate {
  const from = Math.max(0, Math.min(100, params.fromPct));
  const to = Math.max(from, Math.min(100, params.toPct));
  const stationKw = params.stationKw && params.stationKw > 0 ? params.stationKw : 50;
  const vehicleKw = params.vehicleMaxKw && params.vehicleMaxKw > 0 ? params.vehicleMaxKw : null;
  const peak = vehicleKw ? Math.min(stationKw, vehicleKw) : stationKw;
  const estimated = !vehicleKw || !params.stationKw;
  let minutes = 0;
  const kwhPerPct = params.usableKwh / 100;
  for (let s = from; s < to; s += 1) {
    const step = Math.min(1, to - s);
    const kw = peak * curveFactor(s);
    minutes += ((kwhPerPct * step) / (kw * CHARGE_EFFICIENCY)) * 60;
  }
  const addedKwh = kwhPerPct * (to - from);
  return {
    minutes: Math.round(minutes),
    addedKwh: Math.round(addedKwh * 10) / 10,
    effectiveKw: minutes > 0 ? Math.round((addedKwh / (minutes / 60)) * 10) / 10 : 0,
    estimated,
  };
}
