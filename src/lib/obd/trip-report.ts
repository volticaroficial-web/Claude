// Relatório de viagem — agregador PURO sobre obd_samples reais.
//
// Regra do produto (mem://constraints/obd-seriousness):
//  - PID sem leitura → métrica recebe estado "no-data", NUNCA valor 0 ou fabricado.
//  - Distância é integrada pela velocidade (010D) usando trapézio sobre o ts real.
//  - Consumo/eficiência só é calculado quando o PID base existir; senão omitido.
//  - Score de condução é determinístico a partir das amostras (sem ML, sem chute).
//
// PIDs SAE J1979 usados:
//   010C RPM  | 010D Vel (km/h)  | 0105 ECT (°C)
//   0142 V    | 015C Óleo (°C)  | 0146 Ar amb (°C)
//   015E Cons motor (L/h)        | 015B SoC HV (%)  | 012F Combustível (%)

export type SampleIn = { ts: string | number; pid: string; value_num: number | null };

export type MetricState = "ok" | "no-data";

export type Metric = {
  state: MetricState;
  value: number | null;
  unit: string;
};

export type TripReport = {
  /** segundos com amostras válidas */
  durationSec: number;
  /** km integrado da curva de velocidade (010D) */
  distanceKm: Metric;
  avgSpeed: Metric;        // km/h (apenas com motor em movimento, v>1)
  maxSpeed: Metric;        // km/h
  movingTimeSec: number;   // tempo com v>1
  idleTimeSec: number;     // tempo com v<=1 e RPM>0

  rpmAvg: Metric;
  rpmMax: Metric;

  ectMax: Metric;          // °C — temp. líquido motor
  oilMax: Metric;          // °C
  ambient: Metric;         // °C — média
  voltageMin: Metric;      // V — pior valor (cranking, idle)
  voltageAvg: Metric;

  /** Combustão: consumo integrado em litros via PID 015E (L/h). */
  fuelLiters: Metric;
  fuelEconomyKmPerL: Metric;

  /** Elétrico: ΔSoC em pontos percentuais (015B) e energia/100km estimada quando houver capacidade futura. */
  socDelta: Metric;        // pp (positivo = ganho, negativo = consumo)

  /** Eventos derivados (contagens) */
  hardAccelEvents: number; // Δv >= 14 km/h em ≤1 s
  hardBrakeEvents: number; // Δv <= -14 km/h em ≤1 s
  highRpmSeconds: number;  // tempo com RPM > 4000

  /** Score 0-100. -1 quando não há dados suficientes. */
  drivingScore: number;

  /** PIDs que não apareceram nem uma vez na sessão */
  missingPids: string[];
};

const NO_DATA = (unit: string): Metric => ({ state: "no-data", value: null, unit });
const OK = (value: number, unit: string): Metric => ({ state: "ok", value, unit });

function tsMs(t: string | number): number {
  return typeof t === "number" ? t : new Date(t).getTime();
}

function bucketByPid(samples: SampleIn[]): Map<string, Array<{ t: number; v: number }>> {
  const m = new Map<string, Array<{ t: number; v: number }>>();
  for (const s of samples) {
    if (s.value_num === null || s.value_num === undefined) continue;
    const v = Number(s.value_num);
    if (!Number.isFinite(v)) continue;
    const t = tsMs(s.ts);
    if (!Number.isFinite(t)) continue;
    const pid = s.pid.toUpperCase();
    const arr = m.get(pid) ?? [];
    arr.push({ t, v });
    m.set(pid, arr);
  }
  for (const arr of m.values()) arr.sort((a, b) => a.t - b.t);
  return m;
}

/** Integra y(t) por trapézio. Retorna unidade base * tempo_em_horas. */
function integrateOverHours(points: Array<{ t: number; v: number }>): number {
  if (points.length < 2) return 0;
  let acc = 0;
  for (let i = 1; i < points.length; i++) {
    const dtH = (points[i].t - points[i - 1].t) / 3_600_000;
    if (dtH <= 0 || dtH > 0.25) continue; // ignora gaps > 15 min
    acc += ((points[i].v + points[i - 1].v) / 2) * dtH;
  }
  return acc;
}

export function computeTripReport(samples: SampleIn[]): TripReport {
  const required = ["010C", "010D", "0105", "0142", "015C", "0146", "015E", "015B", "012F"];
  const byPid = bucketByPid(samples);

  const speed = byPid.get("010D") ?? [];
  const rpm = byPid.get("010C") ?? [];
  const ect = byPid.get("0105") ?? [];
  const oil = byPid.get("015C") ?? [];
  const ambient = byPid.get("0146") ?? [];
  const volts = byPid.get("0142") ?? [];
  const fuelRateLh = byPid.get("015E") ?? [];
  const soc = byPid.get("015B") ?? [];

  // duração total da sessão (qualquer PID)
  let tMin = Infinity, tMax = -Infinity;
  for (const arr of byPid.values()) {
    if (arr.length) { if (arr[0].t < tMin) tMin = arr[0].t; if (arr[arr.length - 1].t > tMax) tMax = arr[arr.length - 1].t; }
  }
  const durationSec = Number.isFinite(tMin) && Number.isFinite(tMax) ? Math.max(0, (tMax - tMin) / 1000) : 0;

  // Distância e tempos
  let distanceKm = 0, movingTimeSec = 0, idleTimeSec = 0;
  let speedSum = 0, speedSumN = 0, speedMax = 0;
  let hardAccel = 0, hardBrake = 0;
  for (let i = 1; i < speed.length; i++) {
    const dt = (speed[i].t - speed[i - 1].t) / 1000;
    if (dt <= 0 || dt > 60) continue;
    const v = speed[i].v;
    const vPrev = speed[i - 1].v;
    const avgV = (v + vPrev) / 2;
    distanceKm += (avgV * dt) / 3600;
    if (avgV > 1) movingTimeSec += dt; else {
      // só conta idle quando o motor está rodando (precisa de RPM no mesmo instante)
      const r = nearest(rpm, speed[i].t);
      if (r !== null && r > 200) idleTimeSec += dt;
    }
    if (v > speedMax) speedMax = v;
    if (avgV > 1) { speedSum += avgV * dt; speedSumN += dt; }
    if (dt <= 2) {
      const dv = v - vPrev;
      if (dv >= 14) hardAccel++;
      if (dv <= -14) hardBrake++;
    }
  }

  // RPM
  let rpmSum = 0, rpmN = 0, rpmMax = 0, highRpmSec = 0;
  for (let i = 0; i < rpm.length; i++) {
    rpmSum += rpm[i].v; rpmN++; if (rpm[i].v > rpmMax) rpmMax = rpm[i].v;
    if (i > 0) {
      const dt = (rpm[i].t - rpm[i - 1].t) / 1000;
      if (dt > 0 && dt < 30 && (rpm[i].v + rpm[i - 1].v) / 2 > 4000) highRpmSec += dt;
    }
  }

  // Combustão: litros totais = ∫ L/h dt
  const fuelLiters = fuelRateLh.length >= 2 ? integrateOverHours(fuelRateLh) : null;
  const fuelEconomy =
    fuelLiters !== null && fuelLiters > 0.05 && distanceKm > 0.1
      ? distanceKm / fuelLiters
      : null;

  // SoC delta
  let socDelta: number | null = null;
  if (soc.length >= 2) socDelta = soc[soc.length - 1].v - soc[0].v;

  // Tensão
  const vAvg = volts.length ? volts.reduce((a, b) => a + b.v, 0) / volts.length : null;
  const vMin = volts.length ? volts.reduce((m, b) => Math.min(m, b.v), Infinity) : null;

  // Score determinístico
  const score = computeScore({
    durationSec,
    distanceKm,
    hardAccel,
    hardBrake,
    highRpmSec,
    idleTimeSec,
    movingTimeSec,
  });

  // PIDs ausentes
  const missingPids = required.filter((p) => !(byPid.get(p)?.length));

  return {
    durationSec,
    distanceKm: speed.length >= 2 ? OK(round(distanceKm, 2), "km") : NO_DATA("km"),
    avgSpeed: speedSumN > 0 ? OK(round(speedSum / speedSumN, 1), "km/h") : NO_DATA("km/h"),
    maxSpeed: speed.length ? OK(round(speedMax, 0), "km/h") : NO_DATA("km/h"),
    movingTimeSec: Math.round(movingTimeSec),
    idleTimeSec: Math.round(idleTimeSec),

    rpmAvg: rpmN ? OK(Math.round(rpmSum / rpmN), "rpm") : NO_DATA("rpm"),
    rpmMax: rpmN ? OK(Math.round(rpmMax), "rpm") : NO_DATA("rpm"),

    ectMax: ect.length ? OK(round(Math.max(...ect.map((p) => p.v)), 1), "°C") : NO_DATA("°C"),
    oilMax: oil.length ? OK(round(Math.max(...oil.map((p) => p.v)), 1), "°C") : NO_DATA("°C"),
    ambient: ambient.length ? OK(round(ambient.reduce((a, b) => a + b.v, 0) / ambient.length, 1), "°C") : NO_DATA("°C"),
    voltageMin: vMin !== null && Number.isFinite(vMin) ? OK(round(vMin, 2), "V") : NO_DATA("V"),
    voltageAvg: vAvg !== null ? OK(round(vAvg, 2), "V") : NO_DATA("V"),

    fuelLiters: fuelLiters !== null ? OK(round(fuelLiters, 3), "L") : NO_DATA("L"),
    fuelEconomyKmPerL: fuelEconomy !== null ? OK(round(fuelEconomy, 2), "km/L") : NO_DATA("km/L"),

    socDelta: socDelta !== null ? OK(round(socDelta, 1), "pp") : NO_DATA("pp"),

    hardAccelEvents: hardAccel,
    hardBrakeEvents: hardBrake,
    highRpmSeconds: Math.round(highRpmSec),

    drivingScore: score,
    missingPids,
  };
}

function nearest(arr: Array<{ t: number; v: number }>, t: number): number | null {
  if (!arr.length) return null;
  // binary search
  let lo = 0, hi = arr.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].t < t) lo = mid + 1; else hi = mid;
  }
  const a = arr[lo];
  const b = arr[Math.max(0, lo - 1)];
  if (Math.abs(a.t - t) > 5000 && Math.abs(b.t - t) > 5000) return null;
  return Math.abs(a.t - t) < Math.abs(b.t - t) ? a.v : b.v;
}

function round(v: number, d: number): number {
  const m = Math.pow(10, d);
  return Math.round(v * m) / m;
}

function computeScore(p: {
  durationSec: number; distanceKm: number;
  hardAccel: number; hardBrake: number; highRpmSec: number;
  idleTimeSec: number; movingTimeSec: number;
}): number {
  // Sem dados mínimos: -1 ("indisponível"). 60s de movimento OU 0.5 km.
  if (p.movingTimeSec < 60 && p.distanceKm < 0.5) return -1;
  const km = Math.max(0.5, p.distanceKm);
  const accelPenalty = (p.hardAccel / km) * 6;
  const brakePenalty = (p.hardBrake / km) * 6;
  const rpmPenalty = Math.min(20, (p.highRpmSec / Math.max(60, p.movingTimeSec)) * 100);
  const idleRatio = p.idleTimeSec / Math.max(60, p.idleTimeSec + p.movingTimeSec);
  const idlePenalty = idleRatio > 0.4 ? (idleRatio - 0.4) * 50 : 0;
  const score = 100 - accelPenalty - brakePenalty - rpmPenalty - idlePenalty;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}h ${m}min`;
  if (m > 0) return `${m}min ${s}s`;
  return `${s}s`;
}
