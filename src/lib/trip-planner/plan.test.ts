import { describe, it, expect } from "vitest";
import { buildTripPlan } from "./plan";
import { estimateCharge } from "./charging";

const base = { startPct: 90, reservePct: 10, chargeToPct: 80, kmPerPct: 3, usableKwh: 60, vehicleMaxKw: 100 };

describe("trip planner", () => {
  it("viagem curta não precisa de recarga e chega segura", () => {
    const r = buildTripPlan({ ...base, totalKm: 120, stops: [] });
    expect(r.arrivalPct).toBe(50);
    expect(r.safe).toBe(true);
  });
  it("uma parada recarrega até a saída planejada", () => {
    const r = buildTripPlan({ ...base, totalKm: 400, stops: [{ name: "A", km: 210, stationKw: 120, compatible: true }] });
    expect(r.legs[0]!.arrivePct).toBe(20);
    expect(r.legs[0]!.charge!.toPct).toBe(80);
    expect(r.arrivalPct).toBe(17);
    expect(r.safe).toBe(true);
  });
  it("trecho sem autonomia é crítico e plano não é seguro", () => {
    const r = buildTripPlan({ ...base, totalKm: 300, stops: [] });
    expect(r.safe).toBe(false);
  });
  it("posto incompatível não recarrega", () => {
    const r = buildTripPlan({ ...base, totalKm: 400, stops: [{ name: "X", km: 210, stationKw: 120, compatible: false }] });
    expect(r.legs[0]!.charge).toBeUndefined();
    expect(r.safe).toBe(false);
  });
  it("bateria inicial baixa gera trecho crítico", () => {
    const r = buildTripPlan({ ...base, startPct: 20, totalKm: 60, stops: [] });
    expect(r.safe).toBe(false);
  });
  it("recarga acima de 80% é mais lenta que abaixo de 50%", () => {
    const low = estimateCharge({ fromPct: 20, toPct: 40, usableKwh: 60, stationKw: 100, vehicleMaxKw: 100 });
    const high = estimateCharge({ fromPct: 80, toPct: 100, usableKwh: 60, stationKw: 100, vehicleMaxKw: 100 });
    expect(high.minutes).toBeGreaterThan(low.minutes * 3);
  });
  it("potência limitada pelo veículo", () => {
    const r = estimateCharge({ fromPct: 10, toPct: 40, usableKwh: 60, stationKw: 150, vehicleMaxKw: 50 });
    expect(r.effectiveKw).toBeLessThanOrEqual(50);
  });
});
