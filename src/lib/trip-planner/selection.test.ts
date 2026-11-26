import { describe, expect, it } from "vitest";
import { canContinueTrip, compactVehicleList, selectedSuggestions, summarizeChosenStops } from "./selection";

describe("trip selection", () => {
  const suggestions = [{ station: { id: 1 }, routeKm: 10 }, { station: { id: 2 }, routeKm: 20 }];
  it("suggestions never enter the trip without selection", () => {
    expect(selectedSuggestions(suggestions, [])).toEqual([]);
    expect(selectedSuggestions(suggestions, [2])).toEqual([{ station: { id: 2 }, routeKm: 20 }]);
  });
  it("requires confirmation before continuing", () => {
    expect(canContinueTrip(false, false)).toBe(false);
    expect(canContinueTrip(true, false)).toBe(true);
  });
  it("blocks unsafe or still calculating routes", () => {
    expect(canContinueTrip(true, false)).toBe(true);
    expect(canContinueTrip(true, true)).toBe(false);
  });
  it("compacts the vehicle list only above two registered vehicles", () => {
    expect(compactVehicleList(2)).toBe(false);
    expect(compactVehicleList(3)).toBe(true);
  });
  it("calculates charging only at chosen stops on the actual road distance", () => {
    const base = { polyline: [[0, 0], [0, 1], [0, 2]] as [number, number][], distanceKm: 400, startPct: 90, reservePct: 10, chargeToPct: 80, rangeKm: 300, batteryKwh: 60, vehicleMaxKw: 100, destName: "Destino" };
    const empty = summarizeChosenStops({ ...base, stops: [] });
    expect(empty.trip.chargingMin).toBe(0);
    expect(empty.trip.safe).toBe(false);
    const chosen = summarizeChosenStops({ ...base, stops: [{ lat: 0, lng: 1, name: "Escolhido", powerKw: 100 }] });
    expect(chosen.positions[0]?.km).toBe(200);
    expect(chosen.trip.legs[0]?.charge?.toPct).toBe(80);
    expect(chosen.trip.arrivalPct).toBe(13);
    expect(chosen.trip.safe).toBe(true);
  });
});