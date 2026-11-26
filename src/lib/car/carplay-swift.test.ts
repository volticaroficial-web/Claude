import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync("ios-native/carplay/CarPlaySceneDelegate.swift", "utf8");
describe("CarPlay EV Charging template rules", () => {
  it("never uses CPSearchTemplate (navigation-only, crashes EV Charging apps)", () => {
    expect(src).not.toMatch(/CPSearchTemplate/);
  });
  it("draws stations with a charger icon instead of the default pin", () => {
    expect(src).not.toMatch(/pinImage:\s*nil/);
    expect(src).toMatch(/ev\.charger\.fill/);
  });
  it("starts navigation through the CarPlay scene", () => {
    expect(src).toMatch(/scene\.open\(url/);
  });
});
