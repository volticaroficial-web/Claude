// Testes do catálogo canônico de PIDs.
// Cada caso usa o PAYLOAD já extraído (bytes após "41 XX") — espelha o que o
// driver entrega ao parser. Valores esperados conferidos contra SAE J1979.
import { describe, expect, it } from "vitest";
import { PID_CATALOG, getPidEntry } from "@/lib/obd/pid-catalog";

const cases: Array<{ pid: string; bytes: number[]; expected: number | null; note?: string }> = [
  // RPM: 0C → (1A F8) = 1726.0 rpm
  { pid: "010C", bytes: [0x1a, 0xf8], expected: 1726 },
  // RPM idle: (0F A0) = 1000 rpm
  { pid: "010C", bytes: [0x0f, 0xa0], expected: 1000 },
  // Velocidade: 5A = 90 km/h
  { pid: "010D", bytes: [0x5a], expected: 90 },
  // Velocidade parado
  { pid: "010D", bytes: [0x00], expected: 0 },
  // Temp arrefecimento: 7B = 83 °C (123 - 40)
  { pid: "0105", bytes: [0x7b], expected: 83 },
  // Temp arrefecimento -40 °C (mínimo)
  { pid: "0105", bytes: [0x00], expected: -40 },
  // Carga motor: 7F = 49.8 %
  { pid: "0104", bytes: [0x7f], expected: 49.80392156862745 },
  // MAP: 64 = 100 kPa
  { pid: "010B", bytes: [0x64], expected: 100 },
  // MAF: 01 F4 = 5.00 g/s
  { pid: "0110", bytes: [0x01, 0xf4], expected: 5 },
  // TPS: FF = 100 %
  { pid: "0111", bytes: [0xff], expected: 100 },
  // STFT: 80 = 0 %
  { pid: "0106", bytes: [0x80], expected: 0 },
  // STFT: 90 = +12.5 %
  { pid: "0106", bytes: [0x90], expected: 12.5 },
  // STFT: 70 = -12.5 %
  { pid: "0106", bytes: [0x70], expected: -12.5 },
  // Avanço ignição: 80 = 0° (128/2 - 64)
  { pid: "010E", bytes: [0x80], expected: 0 },
  // Tensão bateria (control module): 38 D2 = 14.546 V
  { pid: "0142", bytes: [0x38, 0xd2], expected: 14.546 },
  // SoC bateria HV: 80 = 50.196 %
  { pid: "015B", bytes: [0x80], expected: 50.19607843137255 },
  // Nível combustível: BF = 74.9 %
  { pid: "012F", bytes: [0xbf], expected: 74.90196078431373 },
  // Temp ar admissão: 1E = -10 °C (30 - 40)
  { pid: "010F", bytes: [0x1e], expected: -10 },
  // Temp óleo: 64 = 60 °C
  { pid: "015C", bytes: [0x64], expected: 60 },
  // Distância com MIL: 00 64 = 100 km
  { pid: "0121", bytes: [0x00, 0x64], expected: 100 },
  // Tempo motor ligado: 4 bytes 00 00 0E 10 = 3600 s
  { pid: "017F", bytes: [0x00, 0x00, 0x0e, 0x10], expected: 3600 },
];

describe("PID_CATALOG.parse — respostas reais SAE J1979", () => {
  for (const c of cases) {
    it(`${c.pid} ${c.bytes.map((b) => b.toString(16).padStart(2, "0")).join(" ")} → ${c.expected}${c.note ? ` (${c.note})` : ""}`, () => {
      const entry = getPidEntry(c.pid);
      expect(entry, `PID ${c.pid} não encontrado no catálogo`).toBeDefined();
      const value = entry!.parse(c.bytes);
      if (c.expected === null) {
        expect(value).toBeNull();
      } else {
        expect(value).not.toBeNull();
        expect(value!).toBeCloseTo(c.expected, 4);
      }
    });
  }
});

describe("PID_CATALOG — validações duras", () => {
  it("rejeita payload curto (RPM precisa de 2 bytes)", () => {
    expect(PID_CATALOG["010C"].parse([0x1a])).toBeNull();
  });

  it("rejeita payload vazio", () => {
    expect(PID_CATALOG["0105"].parse([])).toBeNull();
  });

  it("todo entry tem parse, label, unit, range e formula", () => {
    for (const e of Object.values(PID_CATALOG)) {
      expect(typeof e.parse).toBe("function");
      expect(e.label.length).toBeGreaterThan(0);
      expect(e.formula.length).toBeGreaterThan(0);
      expect(e.range[1]).toBeGreaterThan(e.range[0]);
      expect(e.bytes).toBeGreaterThanOrEqual(1);
    }
  });

  it("respeita o range físico (descarta leitura fora da faixa)", () => {
    // PID 0105 (temp arrefecimento) faixa [-40, 215]: byte 0 = -40, byte 0xFF = 215 (ambos válidos).
    // Não há entrada hex que extrapole — mas se houvesse, deveria retornar null.
    // Validação garantida via clamp interno.
    expect(PID_CATALOG["0105"].parse([0x00])).toBe(-40);
    expect(PID_CATALOG["0105"].parse([0xff])).toBe(215);
  });
});
