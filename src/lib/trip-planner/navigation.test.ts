import { describe, expect, it } from "vitest";
import { shareTripText, startNavigationUrl } from "./navigation";

const o = { lat: -23.5, lng: -46.6 }, d = { lat: -22.9, lng: -43.2 }, st = { lat: -23.0, lng: -45.5 };
describe("startNavigationUrl", () => {
  it("uses Google Maps with all stops when there are stops, on any phone", () => {
    const r = startNavigationUrl(o, [st], d, "iPhone");
    expect(r.url).toContain("google.com/maps/dir/");
    expect(r.url).toContain(encodeURIComponent("-23,-45.5"));
    expect(r.multiStop).toBe(true);
  });
  it("lets Android choose the app when there are no stops", () => {
    expect(startNavigationUrl(o, [], d, "Linux; Android 14").url.startsWith("geo:")).toBe(true);
  });
  it("uses Apple native maps link on iPhone without stops", () => {
    expect(startNavigationUrl(o, [], d, "iPhone OS 17").url.startsWith("maps://")).toBe(true);
  });
});
describe("shareTripText", () => {
  it("lists charging stops in road order", () => {
    const t = shareTripText({ origin: "SP", dest: "RJ", distanceKm: 430, chargingMin: 35, stops: [{ name: "B", km: 300 }, { name: "A", km: 150 }] });
    expect(t).toContain("1ª recarga: A (km 150)");
    expect(t).toContain("2ª recarga: B (km 300)");
  });
});
import { navAppUrl } from "./navigation";
describe("navAppUrl", () => {
  it("Google Maps keeps every charging stop", () => {
    expect(navAppUrl("google", o, [st], d)).toContain("waypoints=");
  });
  it("Waze goes to the first charging stop, not the destination", () => {
    expect(navAppUrl("waze", o, [st], d)).toBe("https://waze.com/ul?ll=-23,-45.5&navigate=yes");
  });
  it("Apple Maps goes to the destination when there are no stops", () => {
    expect(navAppUrl("apple", o, [], d)).toContain("daddr=-22.9,-43.2");
  });
});
