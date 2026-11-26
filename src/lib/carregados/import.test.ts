import { describe, it, expect } from "vitest";
import { toStationRow, distanceM, stateCode, normConnector } from "./import";

const base = { id: 985, name: "Decathlon Campinas", city: "campinas", state: "são paulo (sp)",
  address: "Rod. Dom Pedro I, S/N", status: { kind: "working" },
  connectorSummary: [{ name: "CCS2", maxPowerKw: 50 }] };

describe("carregados import", () => {
  it("maps a station with real values", () => {
    const r = toStationRow(base, { lat: -22.8, lng: -47.0 })!;
    expect(r.power_kw).toBe(50);
    expect(r.connector_type).toBe("CCS2");
    expect(r.state).toBe("SP");
    expect(r.city).toBe("Campinas");
    expect(r.external_id).toBe("985");
  });
  it("discards stations without known power instead of inventing", () => {
    expect(toStationRow({ ...base, connectorSummary: [{ name: "J-1772", maxPowerKw: null }] }, { lat: 0, lng: 0 })).toBeNull();
  });
  it("40m dedup radius distance", () => {
    expect(distanceM({ lat: -23.55, lng: -46.63 }, { lat: -23.5503, lng: -46.63 })).toBeLessThan(40);
    expect(distanceM({ lat: -23.55, lng: -46.63 }, { lat: -23.551, lng: -46.63 })).toBeGreaterThan(40);
  });
  it("helpers", () => {
    expect(stateCode("minas gerais (mg)")).toBe("MG");
    expect(normConnector(["J-1772"])).toBe("Tipo 1");
  });
});
