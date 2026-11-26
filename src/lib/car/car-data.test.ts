import { describe, expect, it } from "vitest";
import { toCarStations, toCarTrip } from "./car-data";

const row = (id: number, lat: number | null, lng: number | null, power: number | null = 50) =>
  ({ id, name: `P${id}`, city: "SP", state: "SP", address: "", lat, lng, power_kw: power, connector_type: "CCS2" });

describe("car stations", () => {
  it("orders by distance and drops stations without location", () => {
    const r = toCarStations([row(1, -23.6, -46.6), row(2, -23.5, -46.6), row(3, null, null)], { lat: -23.5, lng: -46.6 });
    expect(r.map((s) => s.id)).toEqual([2, 1]);
  });
  it("shows explicit text instead of inventing power", () => {
    expect(toCarStations([row(1, -23.5, -46.6, 0)], null)[0]?.subtitle).toContain("Potência não informada");
  });
  it("caps the list for the car screen", () => {
    expect(toCarStations(Array.from({ length: 30 }, (_, i) => row(i, -23, -46)), null)).toHaveLength(12);
  });
});
describe("car station details", () => {
  it("exposes structured power, connectors and address", () => {
    const r = { ...row(1, -23.5, -46.6, 150), address: "Av. Paulista, 1000", connector_type: "CCS2, Tipo 2" };
    const s = toCarStations([r], null)[0];
    expect(s?.powerKw).toBe(150);
    expect(s?.connectors).toEqual(["CCS2", "Tipo 2"]);
    expect(s?.address).toBe("Av. Paulista, 1000, SP - SP");
  });
  it("keeps missing power and connectors empty instead of inventing", () => {
    const s = toCarStations([{ ...row(1, -23.5, -46.6, 0), connector_type: "" }], null)[0];
    expect(s?.powerKw).toBeNull();
    expect(s?.connectors).toEqual([]);
  });
});
describe("car trip", () => {
  it("labels stops in road order", () => {
    const t = toCarTrip({ name: "SP → RJ", dest_label: "RJ", dest_lat: -22.9, dest_lng: -43.2, distance_km: 430,
      stops: [{ name: "A", lat: -23, lng: -45 }, { name: "B", lat: -22.5, lng: -44 }, { name: "sem local" }] });
    expect(t.stops.map((s) => s.title)).toEqual(["1ª recarga", "2ª recarga"]);
  });
});

import { toCarVehicles as tcv } from "./car-data";
describe("toCarVehicles", () => {
  it("puts default first and never invents data", () => {
    const r = tcv([
      { id: 1, nickname: null, brand_text: "BYD", model_text: "Dolphin", purchase_year: 2024, license_plate: "abc1d23", is_default: false },
      { id: 2, nickname: null, brand_text: null, model_text: null, purchase_year: null, license_plate: null, is_default: true },
    ]);
    expect(r[0]).toEqual({ id: 2, title: "Veículo cadastrado", detail: "Dados não informados", isDefault: true });
    expect(r[1]).toEqual({ id: 1, title: "BYD Dolphin", detail: "2024 · ABC1D23", isDefault: false });
  });
});
