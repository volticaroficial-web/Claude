import { describe, it, expect } from "vitest";
import { safeRangeKm, kmPerKwh } from "./driving-style";
describe("estilo de direção", () => {
  it("Normal com 300 km e margem de 10% dá 270 km seguros", () => expect(safeRangeKm(300, "normal")).toBe(270));
  it("Rápido reduz a autonomia em relação ao Normal", () => expect(safeRangeKm(300, "rapido")).toBeLessThan(safeRangeKm(300, "normal")));
  it("Econômico aumenta a autonomia", () => expect(safeRangeKm(300, "eco")).toBe(297));
  it("km/kWh: 300 km / 60 kWh no Normal = 5", () => expect(kmPerKwh(300, 60, "normal")).toBe(5));
  it("autonomia inválida vira 0", () => expect(safeRangeKm(0, "normal")).toBe(0));
});
