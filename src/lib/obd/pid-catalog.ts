// ============================================================================
// Catálogo canônico de PIDs OBD-II — Modo 01 (SAE J1979)
// ----------------------------------------------------------------------------
// Fonte única e versionada das fórmulas oficiais. Todos os parsers do projeto
// (driver ELM327, sessão, UI) DEVEM importar daqui — não duplicar fórmulas.
//
// Referência: SAE J1979 "E/E Diagnostic Test Modes" (revisões 2007/2014/2017),
// ISO 15031-5. Anexos de fabricantes (Modos 21/22) NÃO entram aqui — vão para
// `manufacturer-protocols.ts`.
//
// Cada entrada define:
//   - pid     : comando hex completo (ex: "010C")
//   - label   : descrição PT-BR sóbria, técnica
//   - unit    : unidade SI ou convencional (km/h, °C, kPa, rpm, %, V, etc.)
//   - bytes   : nº de bytes de payload esperados (validação dura)
//   - range   : [min, max] válido fisicamente — leituras fora ⇒ descartadas
//   - parse   : função pura (bytes) → number | null
//   - formula : string legível para auditoria/log
//   - source  : citação curta da norma
// ============================================================================

export const PID_CATALOG_VERSION = "1.0.0";
export const PID_CATALOG_UPDATED = "2026-06-26";

export type PidEntry = {
  pid: string;
  label: string;
  unit: string;
  bytes: number;
  range: [number, number];
  parse: (b: number[]) => number | null;
  formula: string;
  source: string;
};

function need(b: number[], n: number): boolean {
  if (b.length < n) return false;
  for (let i = 0; i < n; i++) if (b[i] === undefined) return false;
  return true;
}

function clamp(value: number | null, min: number, max: number): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

export const PID_CATALOG: Record<string, PidEntry> = {
  "0101": {
    pid: "0101", label: "Monitor status / nº DTCs", unit: "", bytes: 4, range: [0, 127],
    parse: (b) => need(b, 1) ? clamp(b[0] & 0x7f, 0, 127) : null,
    formula: "A & 0x7F", source: "SAE J1979 §B.2",
  },
  "0103": {
    pid: "0103", label: "Status do sistema de combustível", unit: "", bytes: 2, range: [0, 255],
    parse: (b) => need(b, 1) ? clamp(b[0], 0, 255) : null,
    formula: "A", source: "SAE J1979",
  },
  "0104": {
    pid: "0104", label: "Carga calculada do motor", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "0105": {
    pid: "0105", label: "Temperatura do líquido de arrefecimento", unit: "°C", bytes: 1, range: [-40, 215],
    parse: (b) => need(b, 1) ? clamp(b[0] - 40, -40, 215) : null,
    formula: "A - 40", source: "SAE J1979",
  },
  "0106": {
    pid: "0106", label: "Ajuste de combustível curto (banco 1)", unit: "%", bytes: 1, range: [-100, 99.2],
    parse: (b) => need(b, 1) ? clamp((b[0] - 128) * 100 / 128, -100, 99.2) : null,
    formula: "(A - 128) * 100 / 128", source: "SAE J1979",
  },
  "0107": {
    pid: "0107", label: "Ajuste de combustível longo (banco 1)", unit: "%", bytes: 1, range: [-100, 99.2],
    parse: (b) => need(b, 1) ? clamp((b[0] - 128) * 100 / 128, -100, 99.2) : null,
    formula: "(A - 128) * 100 / 128", source: "SAE J1979",
  },
  "010A": {
    pid: "010A", label: "Pressão de combustível", unit: "kPa", bytes: 1, range: [0, 765],
    parse: (b) => need(b, 1) ? clamp(b[0] * 3, 0, 765) : null,
    formula: "A * 3", source: "SAE J1979",
  },
  "010B": {
    pid: "010B", label: "Pressão absoluta no coletor (MAP)", unit: "kPa", bytes: 1, range: [0, 255],
    parse: (b) => need(b, 1) ? clamp(b[0], 0, 255) : null,
    formula: "A", source: "SAE J1979",
  },
  "010C": {
    pid: "010C", label: "Rotação do motor (RPM)", unit: "rpm", bytes: 2, range: [0, 16383.75],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) / 4, 0, 16383.75) : null,
    formula: "(A*256 + B) / 4", source: "SAE J1979",
  },
  "010D": {
    pid: "010D", label: "Velocidade do veículo", unit: "km/h", bytes: 1, range: [0, 255],
    parse: (b) => need(b, 1) ? clamp(b[0], 0, 255) : null,
    formula: "A", source: "SAE J1979",
  },
  "010E": {
    pid: "010E", label: "Avanço de ignição (cilindro 1)", unit: "°", bytes: 1, range: [-64, 63.5],
    parse: (b) => need(b, 1) ? clamp(b[0] / 2 - 64, -64, 63.5) : null,
    formula: "A/2 - 64", source: "SAE J1979",
  },
  "010F": {
    pid: "010F", label: "Temperatura do ar de admissão", unit: "°C", bytes: 1, range: [-40, 215],
    parse: (b) => need(b, 1) ? clamp(b[0] - 40, -40, 215) : null,
    formula: "A - 40", source: "SAE J1979",
  },
  "0110": {
    pid: "0110", label: "Fluxo de massa de ar (MAF)", unit: "g/s", bytes: 2, range: [0, 655.35],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) / 100, 0, 655.35) : null,
    formula: "(A*256 + B) / 100", source: "SAE J1979",
  },
  "0111": {
    pid: "0111", label: "Posição da borboleta", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "0114": {
    pid: "0114", label: "Sensor O₂ B1S1 — tensão", unit: "V", bytes: 2, range: [0, 1.275],
    parse: (b) => need(b, 1) ? clamp(b[0] * 0.005, 0, 1.275) : null,
    formula: "A * 0.005", source: "SAE J1979",
  },
  "0115": {
    pid: "0115", label: "Sensor O₂ B1S2 — tensão", unit: "V", bytes: 2, range: [0, 1.275],
    parse: (b) => need(b, 1) ? clamp(b[0] * 0.005, 0, 1.275) : null,
    formula: "A * 0.005", source: "SAE J1979",
  },
  "0116": {
    pid: "0116", label: "Sensor O₂ B1S3 — tensão", unit: "V", bytes: 2, range: [0, 1.275],
    parse: (b) => need(b, 1) ? clamp(b[0] * 0.005, 0, 1.275) : null,
    formula: "A * 0.005", source: "SAE J1979",
  },
  "0117": {
    pid: "0117", label: "Sensor O₂ B1S4 — tensão", unit: "V", bytes: 2, range: [0, 1.275],
    parse: (b) => need(b, 1) ? clamp(b[0] * 0.005, 0, 1.275) : null,
    formula: "A * 0.005", source: "SAE J1979",
  },
  "0118": {
    pid: "0118", label: "Sensor O₂ B2S1 — tensão", unit: "V", bytes: 2, range: [0, 1.275],
    parse: (b) => need(b, 1) ? clamp(b[0] * 0.005, 0, 1.275) : null,
    formula: "A * 0.005", source: "SAE J1979",
  },
  "0119": {
    pid: "0119", label: "Sensor O₂ B2S2 — tensão", unit: "V", bytes: 2, range: [0, 1.275],
    parse: (b) => need(b, 1) ? clamp(b[0] * 0.005, 0, 1.275) : null,
    formula: "A * 0.005", source: "SAE J1979",
  },
  "011A": {
    pid: "011A", label: "Sensor O₂ B2S3 — tensão", unit: "V", bytes: 2, range: [0, 1.275],
    parse: (b) => need(b, 1) ? clamp(b[0] * 0.005, 0, 1.275) : null,
    formula: "A * 0.005", source: "SAE J1979",
  },
  "011B": {
    pid: "011B", label: "Sensor O₂ B2S4 — tensão", unit: "V", bytes: 2, range: [0, 1.275],
    parse: (b) => need(b, 1) ? clamp(b[0] * 0.005, 0, 1.275) : null,
    formula: "A * 0.005", source: "SAE J1979",
  },
  "011C": {
    pid: "011C", label: "Padrão OBD ao qual o veículo está em conformidade", unit: "", bytes: 1, range: [0, 255],
    parse: (b) => need(b, 1) ? clamp(b[0], 0, 255) : null,
    formula: "A (enum SAE J1979)", source: "SAE J1979",
  },
  "011D": {
    pid: "011D", label: "Sensores O₂ presentes (4 bancos)", unit: "", bytes: 1, range: [0, 255],
    parse: (b) => need(b, 1) ? clamp(b[0], 0, 255) : null,
    formula: "A (bitmask)", source: "SAE J1979",
  },
  "011E": {
    pid: "011E", label: "Status de entrada auxiliar (PTO)", unit: "", bytes: 1, range: [0, 255],
    parse: (b) => need(b, 1) ? clamp(b[0], 0, 255) : null,
    formula: "A (bit 0 = PTO ativo)", source: "SAE J1979",
  },
  "011F": {
    pid: "011F", label: "Tempo desde a partida do motor", unit: "s", bytes: 2, range: [0, 65535],
    parse: (b) => need(b, 2) ? clamp(b[0] * 256 + b[1], 0, 65535) : null,
    formula: "A*256 + B", source: "SAE J1979",
  },
  "0121": {
    pid: "0121", label: "Distância percorrida com MIL ligada", unit: "km", bytes: 2, range: [0, 65535],
    parse: (b) => need(b, 2) ? clamp(b[0] * 256 + b[1], 0, 65535) : null,
    formula: "A*256 + B", source: "SAE J1979",
  },
  "0122": {
    pid: "0122", label: "Pressão do trilho (relativa ao coletor)", unit: "kPa", bytes: 2, range: [0, 5177.265],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 0.079, 0, 5177.265) : null,
    formula: "(A*256 + B) * 0.079", source: "SAE J1979",
  },
  "0123": {
    pid: "0123", label: "Pressão do trilho (injeção direta)", unit: "kPa", bytes: 2, range: [0, 655350],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 10, 0, 655350) : null,
    formula: "(A*256 + B) * 10", source: "SAE J1979",
  },
  "012C": {
    pid: "012C", label: "EGR comandado", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "012D": {
    pid: "012D", label: "Erro de EGR", unit: "%", bytes: 1, range: [-100, 99.2],
    parse: (b) => need(b, 1) ? clamp((b[0] - 128) * 100 / 128, -100, 99.2) : null,
    formula: "(A - 128) * 100 / 128", source: "SAE J1979",
  },
  "012E": {
    pid: "012E", label: "Purga evaporativa comandada", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "012F": {
    pid: "012F", label: "Nível de combustível no tanque", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "0130": {
    pid: "0130", label: "Warm-ups desde o último apagar de DTCs", unit: "", bytes: 1, range: [0, 255],
    parse: (b) => need(b, 1) ? clamp(b[0], 0, 255) : null,
    formula: "A", source: "SAE J1979",
  },
  "0131": {
    pid: "0131", label: "Distância desde o último apagar de DTCs", unit: "km", bytes: 2, range: [0, 65535],
    parse: (b) => need(b, 2) ? clamp(b[0] * 256 + b[1], 0, 65535) : null,
    formula: "A*256 + B", source: "SAE J1979",
  },
  "0132": {
    pid: "0132", label: "Pressão de vapor do sistema evap", unit: "Pa", bytes: 2, range: [-8192, 8191.75],
    parse: (b) => {
      if (!need(b, 2)) return null;
      const raw = (b[0] << 8) | b[1];
      const signed = raw > 0x7fff ? raw - 0x10000 : raw;
      return clamp(signed / 4, -8192, 8191.75);
    },
    formula: "signed16(A,B) / 4", source: "SAE J1979",
  },
  "0133": {
    pid: "0133", label: "Pressão barométrica absoluta", unit: "kPa", bytes: 1, range: [0, 255],
    parse: (b) => need(b, 1) ? clamp(b[0], 0, 255) : null,
    formula: "A", source: "SAE J1979",
  },
  "0134": {
    pid: "0134", label: "Sensor λ B1S1 (wide-range)", unit: "λ", bytes: 4, range: [0, 2],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 2 / 65536, 0, 2) : null,
    formula: "(A*256 + B) * 2 / 65536", source: "SAE J1979",
  },
  "0135": {
    pid: "0135", label: "Sensor λ B1S2 (wide-range)", unit: "λ", bytes: 4, range: [0, 2],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 2 / 65536, 0, 2) : null,
    formula: "(A*256 + B) * 2 / 65536", source: "SAE J1979",
  },
  "0136": {
    pid: "0136", label: "Sensor λ B1S3 (wide-range)", unit: "λ", bytes: 4, range: [0, 2],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 2 / 65536, 0, 2) : null,
    formula: "(A*256 + B) * 2 / 65536", source: "SAE J1979",
  },
  "0137": {
    pid: "0137", label: "Sensor λ B1S4 (wide-range)", unit: "λ", bytes: 4, range: [0, 2],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 2 / 65536, 0, 2) : null,
    formula: "(A*256 + B) * 2 / 65536", source: "SAE J1979",
  },
  "0138": {
    pid: "0138", label: "Sensor λ B2S1 (wide-range)", unit: "λ", bytes: 4, range: [0, 2],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 2 / 65536, 0, 2) : null,
    formula: "(A*256 + B) * 2 / 65536", source: "SAE J1979",
  },
  "0139": {
    pid: "0139", label: "Sensor λ B2S2 (wide-range)", unit: "λ", bytes: 4, range: [0, 2],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 2 / 65536, 0, 2) : null,
    formula: "(A*256 + B) * 2 / 65536", source: "SAE J1979",
  },
  "013A": {
    pid: "013A", label: "Sensor λ B2S3 (wide-range)", unit: "λ", bytes: 4, range: [0, 2],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 2 / 65536, 0, 2) : null,
    formula: "(A*256 + B) * 2 / 65536", source: "SAE J1979",
  },
  "013B": {
    pid: "013B", label: "Sensor λ B2S4 (wide-range)", unit: "λ", bytes: 4, range: [0, 2],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 2 / 65536, 0, 2) : null,
    formula: "(A*256 + B) * 2 / 65536", source: "SAE J1979",
  },
  "013C": {
    pid: "013C", label: "Temperatura do catalisador B1S1", unit: "°C", bytes: 2, range: [-40, 6513.5],
    parse: (b) => need(b, 2) ? clamp(((b[0] * 256 + b[1]) / 10) - 40, -40, 6513.5) : null,
    formula: "(A*256 + B)/10 - 40", source: "SAE J1979",
  },
  "013D": {
    pid: "013D", label: "Temperatura do catalisador B2S1", unit: "°C", bytes: 2, range: [-40, 6513.5],
    parse: (b) => need(b, 2) ? clamp(((b[0] * 256 + b[1]) / 10) - 40, -40, 6513.5) : null,
    formula: "(A*256 + B)/10 - 40", source: "SAE J1979",
  },
  "013E": {
    pid: "013E", label: "Temperatura do catalisador B1S2", unit: "°C", bytes: 2, range: [-40, 6513.5],
    parse: (b) => need(b, 2) ? clamp(((b[0] * 256 + b[1]) / 10) - 40, -40, 6513.5) : null,
    formula: "(A*256 + B)/10 - 40", source: "SAE J1979",
  },
  "013F": {
    pid: "013F", label: "Temperatura do catalisador B2S2", unit: "°C", bytes: 2, range: [-40, 6513.5],
    parse: (b) => need(b, 2) ? clamp(((b[0] * 256 + b[1]) / 10) - 40, -40, 6513.5) : null,
    formula: "(A*256 + B)/10 - 40", source: "SAE J1979",
  },
  "0142": {
    pid: "0142", label: "Tensão do módulo de controle (bateria)", unit: "V", bytes: 2, range: [0, 65.535],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) / 1000, 0, 65.535) : null,
    formula: "(A*256 + B) / 1000", source: "SAE J1979",
  },
  "0143": {
    pid: "0143", label: "Carga absoluta do motor", unit: "%", bytes: 2, range: [0, 25700],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 100 / 255, 0, 25700) : null,
    formula: "(A*256 + B) * 100 / 255", source: "SAE J1979",
  },
  "0144": {
    pid: "0144", label: "Razão de equivalência ar/combustível (λ)", unit: "λ", bytes: 2, range: [0, 2],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 2 / 65536, 0, 2) : null,
    formula: "(A*256 + B) * 2 / 65536", source: "SAE J1979",
  },
  "0145": {
    pid: "0145", label: "Posição relativa da borboleta", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "0146": {
    pid: "0146", label: "Temperatura do ar ambiente", unit: "°C", bytes: 1, range: [-40, 215],
    parse: (b) => need(b, 1) ? clamp(b[0] - 40, -40, 215) : null,
    formula: "A - 40", source: "SAE J1979",
  },
  "0149": {
    pid: "0149", label: "Posição do pedal do acelerador D", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "014A": {
    pid: "014A", label: "Posição do pedal do acelerador E", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "014C": {
    pid: "014C", label: "Acelerador comandado", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "014D": {
    pid: "014D", label: "Tempo com MIL ligada", unit: "min", bytes: 2, range: [0, 65535],
    parse: (b) => need(b, 2) ? clamp(b[0] * 256 + b[1], 0, 65535) : null,
    formula: "A*256 + B", source: "SAE J1979",
  },
  "014E": {
    pid: "014E", label: "Tempo desde o último apagar de DTCs", unit: "min", bytes: 2, range: [0, 65535],
    parse: (b) => need(b, 2) ? clamp(b[0] * 256 + b[1], 0, 65535) : null,
    formula: "A*256 + B", source: "SAE J1979",
  },
  "0151": {
    pid: "0151", label: "Tipo de combustível", unit: "", bytes: 1, range: [0, 23],
    parse: (b) => need(b, 1) ? clamp(b[0], 0, 23) : null,
    formula: "A (enum SAE J1979)", source: "SAE J1979 Tabela B.4",
  },
  "0152": {
    pid: "0152", label: "Porcentagem de etanol no combustível", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "0153": {
    pid: "0153", label: "Pressão absoluta de vapor evap", unit: "kPa", bytes: 2, range: [0, 327.675],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) / 200, 0, 327.675) : null,
    formula: "(A*256 + B) / 200", source: "SAE J1979",
  },
  "0154": {
    pid: "0154", label: "Pressão de vapor evap (delta)", unit: "Pa", bytes: 2, range: [-32767, 32768],
    parse: (b) => {
      if (!need(b, 2)) return null;
      const raw = (b[0] << 8) | b[1];
      const signed = raw > 0x7fff ? raw - 0x10000 : raw;
      return clamp(signed, -32767, 32768);
    },
    formula: "signed16(A,B)", source: "SAE J1979",
  },
  "0159": {
    pid: "0159", label: "Pressão absoluta do trilho de combustível", unit: "kPa", bytes: 2, range: [0, 655350],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) * 10, 0, 655350) : null,
    formula: "(A*256 + B) * 10", source: "SAE J1979",
  },
  "015A": {
    pid: "015A", label: "Posição relativa do pedal do acelerador", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "015B": {
    pid: "015B", label: "Estado de carga da bateria HV (SoC)", unit: "%", bytes: 1, range: [0, 100],
    parse: (b) => need(b, 1) ? clamp((b[0] * 100) / 255, 0, 100) : null,
    formula: "A * 100 / 255", source: "SAE J1979",
  },
  "015C": {
    pid: "015C", label: "Temperatura do óleo do motor", unit: "°C", bytes: 1, range: [-40, 215],
    parse: (b) => need(b, 1) ? clamp(b[0] - 40, -40, 215) : null,
    formula: "A - 40", source: "SAE J1979",
  },
  "015D": {
    pid: "015D", label: "Avanço de injeção", unit: "°", bytes: 2, range: [-210, 301.99],
    parse: (b) => need(b, 2) ? clamp(((b[0] * 256 + b[1]) / 128) - 210, -210, 301.99) : null,
    formula: "(A*256 + B)/128 - 210", source: "SAE J1979",
  },
  "015E": {
    pid: "015E", label: "Taxa de consumo de combustível do motor", unit: "L/h", bytes: 2, range: [0, 3276.75],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) / 20, 0, 3276.75) : null,
    formula: "(A*256 + B) / 20", source: "SAE J1979",
  },
  "015F": {
    pid: "015F", label: "Requisitos de design para emissões", unit: "", bytes: 1, range: [0, 255],
    parse: (b) => need(b, 1) ? clamp(b[0], 0, 255) : null,
    formula: "A (enum)", source: "SAE J1979",
  },
  "0161": {
    pid: "0161", label: "Torque solicitado do motorista", unit: "%", bytes: 1, range: [-125, 130],
    parse: (b) => need(b, 1) ? clamp(b[0] - 125, -125, 130) : null,
    formula: "A - 125", source: "SAE J1979",
  },
  "0162": {
    pid: "0162", label: "Torque real do motor", unit: "%", bytes: 1, range: [-125, 130],
    parse: (b) => need(b, 1) ? clamp(b[0] - 125, -125, 130) : null,
    formula: "A - 125", source: "SAE J1979",
  },
  "0163": {
    pid: "0163", label: "Torque de referência do motor", unit: "Nm", bytes: 2, range: [0, 65535],
    parse: (b) => need(b, 2) ? clamp(b[0] * 256 + b[1], 0, 65535) : null,
    formula: "A*256 + B", source: "SAE J1979",
  },
  "0166": {
    pid: "0166", label: "MAF alternativo (sensor A)", unit: "g/s", bytes: 2, range: [0, 2047.96875],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) / 32, 0, 2047.96875) : null,
    formula: "(A*256 + B) / 32", source: "SAE J1979",
  },
  "0167": {
    pid: "0167", label: "Temperatura do líquido de arrefecimento 2", unit: "°C", bytes: 1, range: [-40, 215],
    parse: (b) => need(b, 1) ? clamp(b[0] - 40, -40, 215) : null,
    formula: "A - 40", source: "SAE J1979",
  },
  "016B": {
    pid: "016B", label: "Temperatura do EGR", unit: "°C", bytes: 1, range: [-40, 215],
    parse: (b) => need(b, 1) ? clamp(b[0] - 40, -40, 215) : null,
    formula: "A - 40", source: "SAE J1979",
  },
  "0170": {
    pid: "0170", label: "Pressão de sobrealimentação (boost)", unit: "kPa", bytes: 2, range: [0, 2047.96875],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) / 32, 0, 2047.96875) : null,
    formula: "(A*256 + B) / 32", source: "SAE J1979",
  },
  "0174": {
    pid: "0174", label: "Rotação do turbocompressor", unit: "rpm", bytes: 2, range: [0, 65535],
    parse: (b) => need(b, 2) ? clamp(b[0] * 256 + b[1], 0, 65535) : null,
    formula: "A*256 + B", source: "SAE J1979",
  },
  "0178": {
    pid: "0178", label: "Temperatura dos gases de escape (banco 1)", unit: "°C", bytes: 2, range: [-40, 6513.5],
    parse: (b) => need(b, 2) ? clamp(((b[0] * 256 + b[1]) / 10) - 40, -40, 6513.5) : null,
    formula: "(A*256 + B)/10 - 40", source: "SAE J1979",
  },
  "0179": {
    pid: "0179", label: "Temperatura dos gases de escape (banco 2)", unit: "°C", bytes: 2, range: [-40, 6513.5],
    parse: (b) => need(b, 2) ? clamp(((b[0] * 256 + b[1]) / 10) - 40, -40, 6513.5) : null,
    formula: "(A*256 + B)/10 - 40", source: "SAE J1979",
  },
  "017F": {
    pid: "017F", label: "Tempo total com motor ligado", unit: "s", bytes: 4, range: [0, 4294967295],
    parse: (b) => need(b, 4) ? clamp((b[0] * 16777216) + (b[1] * 65536) + (b[2] * 256) + b[3], 0, 4294967295) : null,
    formula: "A*2^24 + B*2^16 + C*2^8 + D", source: "SAE J1979",
  },
  "0183": {
    pid: "0183", label: "Sensor de NOx", unit: "ppm", bytes: 2, range: [0, 65535],
    parse: (b) => need(b, 2) ? clamp(b[0] * 256 + b[1], 0, 65535) : null,
    formula: "A*256 + B", source: "SAE J1979",
  },
  "019D": {
    pid: "019D", label: "Taxa instantânea de combustível", unit: "g/s", bytes: 2, range: [0, 1310.7],
    parse: (b) => need(b, 2) ? clamp((b[0] * 256 + b[1]) / 50, 0, 1310.7) : null,
    formula: "(A*256 + B) / 50", source: "SAE J1979",
  },
};

export function getPidEntry(pid: string): PidEntry | undefined {
  return PID_CATALOG[pid.toUpperCase()];
}

export function listPids(): PidEntry[] {
  return Object.values(PID_CATALOG);
}
