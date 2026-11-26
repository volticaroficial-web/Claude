import { describe, it, expect } from "vitest";
import { isBrazil, initialTiles, splitTile, needsSplit, fromDetail, DAILY_IMPORT, BRAZIL } from "./sweep";

describe("carregados sweep", () => {
  it("imports 25 stations per day", () => expect(DAILY_IMPORT).toBe(25));
  it("grid covers all of Brazil", () => {
    const t = initialTiles();
    expect(Math.min(...t.map((x) => x.south))).toBe(BRAZIL.south);
    expect(Math.max(...t.map((x) => x.north))).toBe(BRAZIL.north);
    expect(Math.max(...t.map((x) => x.east))).toBe(BRAZIL.east);
    expect(t.every((x) => x.north - x.south <= 1.5 && x.east - x.west <= 1.5)).toBe(true);
  });
  it("splits areas above the 100-result cap so nothing is left out", () => {
    const t = { north: -22, south: -24, east: -46, west: -48 };
    expect(needsSplit(t, 831)).toBe(true);
    expect(needsSplit(t, 100)).toBe(false);
    const parts = splitTile(t);
    expect(parts).toHaveLength(4);
    expect(parts.reduce((a, p) => a + (p.north - p.south) * (p.east - p.west), 0)).toBeCloseTo(4);
  });
  it("skips stations outside Brazil", () => {
    expect(isBrazil("Chile")).toBe(false);
    expect(isBrazil("brasil")).toBe(true);
  });
  it("reads power and connectors from the detail payload", () => {
    const s = fromDetail({ station: { id: 1012, name: "Campinas CPFL", address: "x", charging: { averagePowerKw: 44, connectorSummary: [{ name: "CCS2", maxPowerKw: 50 }] } } });
    expect(s?.connectorSummary?.[0]?.maxPowerKw).toBe(50);
    expect(fromDetail({})).toBeNull();
  });
});
