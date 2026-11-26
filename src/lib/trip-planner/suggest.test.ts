import { describe, it, expect } from "vitest";
import { suggestStops } from "./suggest";
const base = { reservePct: 10, chargeToPct: 80, kmPerPct: 4 };
describe("suggestStops", () => {
  it("sem parada quando a autonomia cobre a viagem com reserva", () => {
    expect(suggestStops({ ...base, totalKm: 300, startPct: 90, candidates: [{ id: 1, km: 150, powerKw: 100, detourKm: 1, compatible: true }] })).toEqual({ ids: [], ok: true });
  });
  it("prefere carregador rápido a um lento no mesmo trecho", () => {
    const r = suggestStops({ ...base, totalKm: 500, startPct: 90, candidates: [
      { id: 1, km: 250, powerKw: 22, detourKm: 0.5, compatible: true },
      { id: 2, km: 240, powerKw: 150, detourKm: 1, compatible: true },
    ] });
    expect(r).toEqual({ ids: [2], ok: true });
  });
  it("ignora posto incompatível e avisa trecho sem posto", () => {
    expect(suggestStops({ ...base, totalKm: 600, startPct: 50, candidates: [{ id: 1, km: 100, powerKw: 100, detourKm: 1, compatible: false }] }).ok).toBe(false);
  });
});
