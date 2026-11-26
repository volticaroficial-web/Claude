// Testes do catálogo de DTCs e parser SAE J2012.
import { describe, expect, it } from "vitest";
import { describeDtc, getDtc, parseDtcBytes, DTC_CATALOG } from "@/lib/obd/dtc-catalog";

describe("parseDtcBytes — codificação SAE J2012", () => {
  it("decodifica P0301 (falha cilindro 1)", () => {
    // P = 00 / 0 / 301 → byte A = 0000 0011 = 0x03, byte B = 0x01
    expect(parseDtcBytes([0x03, 0x01])).toEqual(["P0301"]);
  });

  it("decodifica P0420 (catalisador)", () => {
    // P = 00 / 0 / 420 → A = 0000 0100, B = 0x20
    expect(parseDtcBytes([0x04, 0x20])).toEqual(["P0420"]);
  });

  it("decodifica C0035 (sensor roda)", () => {
    // C = 01 / 0 / 035 → A = 0100 0000, B = 0x35
    expect(parseDtcBytes([0x40, 0x35])).toEqual(["C0035"]);
  });

  it("decodifica B0001 (airbag)", () => {
    // B = 10 / 0 / 001 → A = 1000 0000, B = 0x01
    expect(parseDtcBytes([0x80, 0x01])).toEqual(["B0001"]);
  });

  it("decodifica U0100 (perda ECM)", () => {
    // U = 11 / 0 / 100 → A = 1100 0001, B = 0x00
    expect(parseDtcBytes([0xc1, 0x00])).toEqual(["U0100"]);
  });

  it("ignora pares 00 00 (padding)", () => {
    expect(parseDtcBytes([0x03, 0x01, 0x00, 0x00, 0x04, 0x20])).toEqual(["P0301", "P0420"]);
  });

  it("retorna lista vazia quando só há padding", () => {
    expect(parseDtcBytes([0x00, 0x00, 0x00, 0x00])).toEqual([]);
  });

  it("remove duplicatas", () => {
    expect(parseDtcBytes([0x03, 0x01, 0x03, 0x01])).toEqual(["P0301"]);
  });

  it("decodifica múltiplos DTCs de tipos diferentes", () => {
    expect(parseDtcBytes([0x03, 0x01, 0xc1, 0x00, 0x40, 0x35])).toEqual(["P0301", "U0100", "C0035"]);
  });
});

describe("describeDtc — descrições PT-BR", () => {
  it("retorna descrição catalogada para códigos conhecidos", () => {
    const p0420 = describeDtc("P0420");
    expect(p0420.description).toMatch(/catalisador/i);
    expect(p0420.severity).toBe("medium");
    expect(p0420.system).toMatch(/Emissões/);
  });

  it("normaliza caixa", () => {
    expect(describeDtc("p0301").code).toBe("P0301");
  });

  it("marca códigos de fabricante (P1xxx) como tal", () => {
    const r = describeDtc("P1234");
    expect(r.description).toMatch(/fabricante/i);
    expect(getDtc("P1234")).toBeUndefined();
  });

  it("códigos comuns têm flag common=true", () => {
    expect(DTC_CATALOG["P0300"].common).toBe(true);
    expect(DTC_CATALOG["P0420"].common).toBe(true);
  });

  it("todo entry catalogado tem descrição não vazia e severidade válida", () => {
    const valid = new Set(["info", "low", "medium", "high"]);
    for (const e of Object.values(DTC_CATALOG)) {
      expect(e.description.length).toBeGreaterThan(5);
      expect(valid.has(e.severity)).toBe(true);
      expect(e.code).toMatch(/^[PBCU][0-9A-F]{4}$/);
    }
  });
});
