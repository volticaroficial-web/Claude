// ============================================================================
// Catálogo de DTCs (Diagnostic Trouble Codes) em PT-BR
// ----------------------------------------------------------------------------
// Cobre DTCs SAE J2012 genéricos (P0xxx, B0xxx, C0xxx, U0xxx) — os mais
// comuns em diagnóstico veicular. Códigos específicos de fabricante
// (P1xxx, B1xxx, C1xxx, U1xxx) NÃO entram aqui — são tratados por
// `manufacturer-protocols.ts` quando aplicável.
//
// Cada entrada traz:
//   - code        : código SAE (5 caracteres, ex: "P0301")
//   - description : descrição técnica curta em PT-BR
//   - system      : subsistema afetado
//   - severity    : "info" | "low" | "medium" | "high"
//   - common      : true para falhas mais frequentes
//
// Fonte: SAE J2012 (revisão 2016). Tradução técnica curada.
// ============================================================================

export const DTC_CATALOG_VERSION = "1.0.0";
export const DTC_CATALOG_UPDATED = "2026-06-26";

export type DtcSeverity = "info" | "low" | "medium" | "high";
export type DtcSystem =
  | "Powertrain - Combustível/Ar"
  | "Powertrain - Ignição"
  | "Powertrain - Emissões"
  | "Powertrain - Velocidade/Marcha lenta"
  | "Powertrain - Câmbio"
  | "Powertrain - Híbrido/Elétrico"
  | "Powertrain - Genérico"
  | "Body"
  | "Chassis"
  | "Network/Comunicação";

export type DtcEntry = {
  code: string;
  description: string;
  system: DtcSystem;
  severity: DtcSeverity;
  common?: boolean;
};

export const DTC_CATALOG: Record<string, DtcEntry> = {
  // ---------- P00xx - Combustível e medição de ar ----------
  P0010: { code: "P0010", description: "Atuador 'A' do comando de válvulas — circuito (banco 1)", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0011: { code: "P0011", description: "Posição do comando de válvulas 'A' — avanço excessivo (banco 1)", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0014: { code: "P0014", description: "Posição do comando de válvulas 'B' — avanço excessivo (banco 1)", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0016: { code: "P0016", description: "Correlação entre virabrequim e comando de válvulas (banco 1, sensor A)", system: "Powertrain - Ignição", severity: "high", common: true },
  P0020: { code: "P0020", description: "Atuador 'A' do comando de válvulas — circuito (banco 2)", system: "Powertrain - Combustível/Ar", severity: "medium" },

  // ---------- P01xx - Sensores combustível/ar ----------
  P0100: { code: "P0100", description: "Circuito do sensor de fluxo de ar (MAF) — falha", system: "Powertrain - Combustível/Ar", severity: "high" },
  P0101: { code: "P0101", description: "Sensor de fluxo de ar (MAF) — fora da faixa esperada", system: "Powertrain - Combustível/Ar", severity: "medium", common: true },
  P0102: { code: "P0102", description: "Sensor MAF — sinal muito baixo", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0103: { code: "P0103", description: "Sensor MAF — sinal muito alto", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0106: { code: "P0106", description: "Sensor MAP/barométrico — desempenho/faixa", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0107: { code: "P0107", description: "Sensor MAP — sinal muito baixo", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0108: { code: "P0108", description: "Sensor MAP — sinal muito alto", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0112: { code: "P0112", description: "Sensor de temperatura do ar de admissão — sinal baixo", system: "Powertrain - Combustível/Ar", severity: "low" },
  P0113: { code: "P0113", description: "Sensor de temperatura do ar de admissão — sinal alto", system: "Powertrain - Combustível/Ar", severity: "low" },
  P0117: { code: "P0117", description: "Sensor de temperatura do líquido de arrefecimento — sinal baixo", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0118: { code: "P0118", description: "Sensor de temperatura do líquido de arrefecimento — sinal alto", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0121: { code: "P0121", description: "Sensor de posição da borboleta (TPS) — desempenho", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0122: { code: "P0122", description: "Sensor TPS 'A' — sinal baixo", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0123: { code: "P0123", description: "Sensor TPS 'A' — sinal alto", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0128: { code: "P0128", description: "Temperatura do líquido de arrefecimento abaixo do regulado (termostato)", system: "Powertrain - Combustível/Ar", severity: "low", common: true },
  P0130: { code: "P0130", description: "Sensor de oxigênio — circuito (banco 1, sensor 1)", system: "Powertrain - Emissões", severity: "medium" },
  P0133: { code: "P0133", description: "Sensor de oxigênio — resposta lenta (banco 1, sensor 1)", system: "Powertrain - Emissões", severity: "medium", common: true },
  P0134: { code: "P0134", description: "Sensor de oxigênio — sem atividade (banco 1, sensor 1)", system: "Powertrain - Emissões", severity: "medium" },
  P0135: { code: "P0135", description: "Aquecedor do sensor de oxigênio — circuito (banco 1, sensor 1)", system: "Powertrain - Emissões", severity: "medium" },
  P0136: { code: "P0136", description: "Sensor de oxigênio — circuito (banco 1, sensor 2)", system: "Powertrain - Emissões", severity: "low" },
  P0141: { code: "P0141", description: "Aquecedor do sensor de oxigênio — circuito (banco 1, sensor 2)", system: "Powertrain - Emissões", severity: "low" },
  P0171: { code: "P0171", description: "Mistura pobre demais (banco 1)", system: "Powertrain - Combustível/Ar", severity: "medium", common: true },
  P0172: { code: "P0172", description: "Mistura rica demais (banco 1)", system: "Powertrain - Combustível/Ar", severity: "medium", common: true },
  P0174: { code: "P0174", description: "Mistura pobre demais (banco 2)", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0175: { code: "P0175", description: "Mistura rica demais (banco 2)", system: "Powertrain - Combustível/Ar", severity: "medium" },
  P0190: { code: "P0190", description: "Sensor de pressão do trilho — circuito", system: "Powertrain - Combustível/Ar", severity: "high" },

  // ---------- P02xx - Injetores ----------
  P0201: { code: "P0201", description: "Injetor cilindro 1 — circuito aberto", system: "Powertrain - Combustível/Ar", severity: "high" },
  P0202: { code: "P0202", description: "Injetor cilindro 2 — circuito aberto", system: "Powertrain - Combustível/Ar", severity: "high" },
  P0203: { code: "P0203", description: "Injetor cilindro 3 — circuito aberto", system: "Powertrain - Combustível/Ar", severity: "high" },
  P0204: { code: "P0204", description: "Injetor cilindro 4 — circuito aberto", system: "Powertrain - Combustível/Ar", severity: "high" },
  P0217: { code: "P0217", description: "Temperatura do motor acima do limite (superaquecimento)", system: "Powertrain - Combustível/Ar", severity: "high" },
  P0234: { code: "P0234", description: "Sobrealimentação (boost) excessiva", system: "Powertrain - Combustível/Ar", severity: "high" },
  P0299: { code: "P0299", description: "Sobrealimentação (boost) insuficiente", system: "Powertrain - Combustível/Ar", severity: "medium", common: true },

  // ---------- P03xx - Ignição/falhas de combustão ----------
  P0300: { code: "P0300", description: "Falha de combustão aleatória (múltiplos cilindros)", system: "Powertrain - Ignição", severity: "high", common: true },
  P0301: { code: "P0301", description: "Falha de combustão no cilindro 1", system: "Powertrain - Ignição", severity: "high", common: true },
  P0302: { code: "P0302", description: "Falha de combustão no cilindro 2", system: "Powertrain - Ignição", severity: "high", common: true },
  P0303: { code: "P0303", description: "Falha de combustão no cilindro 3", system: "Powertrain - Ignição", severity: "high", common: true },
  P0304: { code: "P0304", description: "Falha de combustão no cilindro 4", system: "Powertrain - Ignição", severity: "high", common: true },
  P0305: { code: "P0305", description: "Falha de combustão no cilindro 5", system: "Powertrain - Ignição", severity: "high" },
  P0306: { code: "P0306", description: "Falha de combustão no cilindro 6", system: "Powertrain - Ignição", severity: "high" },
  P0335: { code: "P0335", description: "Sensor de posição do virabrequim 'A' — circuito", system: "Powertrain - Ignição", severity: "high", common: true },
  P0340: { code: "P0340", description: "Sensor de posição do comando de válvulas 'A' — circuito (banco 1)", system: "Powertrain - Ignição", severity: "high" },
  P0351: { code: "P0351", description: "Bobina de ignição 'A' — circuito primário/secundário", system: "Powertrain - Ignição", severity: "high" },
  P0352: { code: "P0352", description: "Bobina de ignição 'B' — circuito primário/secundário", system: "Powertrain - Ignição", severity: "high" },

  // ---------- P04xx - Emissões auxiliares ----------
  P0401: { code: "P0401", description: "Recirculação de gases (EGR) — fluxo insuficiente", system: "Powertrain - Emissões", severity: "medium", common: true },
  P0402: { code: "P0402", description: "Recirculação de gases (EGR) — fluxo excessivo", system: "Powertrain - Emissões", severity: "medium" },
  P0420: { code: "P0420", description: "Eficiência do catalisador abaixo do limiar (banco 1)", system: "Powertrain - Emissões", severity: "medium", common: true },
  P0430: { code: "P0430", description: "Eficiência do catalisador abaixo do limiar (banco 2)", system: "Powertrain - Emissões", severity: "medium" },
  P0440: { code: "P0440", description: "Sistema de controle de evaporativos — falha", system: "Powertrain - Emissões", severity: "low" },
  P0441: { code: "P0441", description: "EVAP — fluxo de purga incorreto", system: "Powertrain - Emissões", severity: "low" },
  P0442: { code: "P0442", description: "EVAP — pequeno vazamento detectado", system: "Powertrain - Emissões", severity: "low", common: true },
  P0455: { code: "P0455", description: "EVAP — grande vazamento detectado (tampa do tanque?)", system: "Powertrain - Emissões", severity: "low", common: true },
  P0456: { code: "P0456", description: "EVAP — vazamento muito pequeno", system: "Powertrain - Emissões", severity: "low" },

  // ---------- P05xx - Velocidade/marcha lenta ----------
  P0500: { code: "P0500", description: "Sensor de velocidade do veículo (VSS) — falha", system: "Powertrain - Velocidade/Marcha lenta", severity: "high" },
  P0505: { code: "P0505", description: "Sistema de controle de marcha lenta — falha", system: "Powertrain - Velocidade/Marcha lenta", severity: "medium" },
  P0506: { code: "P0506", description: "Marcha lenta abaixo do esperado", system: "Powertrain - Velocidade/Marcha lenta", severity: "low" },
  P0507: { code: "P0507", description: "Marcha lenta acima do esperado", system: "Powertrain - Velocidade/Marcha lenta", severity: "low" },

  // ---------- P06xx - ECU ----------
  P0600: { code: "P0600", description: "Erro de comunicação no barramento serial", system: "Network/Comunicação", severity: "high" },
  P0601: { code: "P0601", description: "ECU — erro de checksum da memória interna", system: "Powertrain - Genérico", severity: "high" },
  P0606: { code: "P0606", description: "ECM/PCM — falha interna do processador", system: "Powertrain - Genérico", severity: "high" },
  P062F: { code: "P062F", description: "ECU — erro de memória de longo prazo (EEPROM)", system: "Powertrain - Genérico", severity: "medium" },

  // ---------- P07xx - Transmissão ----------
  P0700: { code: "P0700", description: "Sistema de controle da transmissão — falha detectada", system: "Powertrain - Câmbio", severity: "high" },
  P0715: { code: "P0715", description: "Sensor de rotação de entrada da transmissão — circuito", system: "Powertrain - Câmbio", severity: "high" },
  P0720: { code: "P0720", description: "Sensor de rotação de saída da transmissão — circuito", system: "Powertrain - Câmbio", severity: "high" },
  P0730: { code: "P0730", description: "Relação de marchas incorreta", system: "Powertrain - Câmbio", severity: "high" },
  P0741: { code: "P0741", description: "Conversor de torque — solenoide travada/aberta", system: "Powertrain - Câmbio", severity: "medium" },
  P0750: { code: "P0750", description: "Solenoide de troca 'A' — circuito", system: "Powertrain - Câmbio", severity: "medium" },

  // ---------- P0Axx / P0Bxx — Híbridos/Elétricos ----------
  P0A0F: { code: "P0A0F", description: "Sistema de bateria de alta tensão — falha de isolamento", system: "Powertrain - Híbrido/Elétrico", severity: "high" },
  P0A1F: { code: "P0A1F", description: "Controlador da bateria HV — falha interna", system: "Powertrain - Híbrido/Elétrico", severity: "high" },
  P0A7F: { code: "P0A7F", description: "Bateria HV — degradação detectada", system: "Powertrain - Híbrido/Elétrico", severity: "medium", common: true },
  P0A80: { code: "P0A80", description: "Substituir pacote da bateria de alta tensão", system: "Powertrain - Híbrido/Elétrico", severity: "high", common: true },
  P0A8A: { code: "P0A8A", description: "Sistema de carregamento da bateria HV — falha", system: "Powertrain - Híbrido/Elétrico", severity: "high" },
  P0AA6: { code: "P0AA6", description: "Bateria HV — perda de isolamento elétrico", system: "Powertrain - Híbrido/Elétrico", severity: "high" },
  P0B3D: { code: "P0B3D", description: "Sensor 'A' de tensão da bateria HV — circuito alto", system: "Powertrain - Híbrido/Elétrico", severity: "medium" },

  // ---------- B - Body (carroceria) ----------
  B0001: { code: "B0001", description: "Airbag do motorista — falha de implantação", system: "Body", severity: "high" },
  B0010: { code: "B0010", description: "Airbag do passageiro — falha de implantação", system: "Body", severity: "high" },
  B1000: { code: "B1000", description: "Falha genérica do módulo de carroceria", system: "Body", severity: "medium" },

  // ---------- C - Chassis ----------
  C0035: { code: "C0035", description: "Sensor de velocidade da roda dianteira esquerda — circuito", system: "Chassis", severity: "high" },
  C0040: { code: "C0040", description: "Sensor de velocidade da roda dianteira direita — circuito", system: "Chassis", severity: "high" },
  C0045: { code: "C0045", description: "Sensor de velocidade da roda traseira esquerda — circuito", system: "Chassis", severity: "high" },
  C0050: { code: "C0050", description: "Sensor de velocidade da roda traseira direita — circuito", system: "Chassis", severity: "high" },
  C0110: { code: "C0110", description: "Atuador/bomba do ABS — falha", system: "Chassis", severity: "high" },

  // ---------- U - Network/Comunicação ----------
  U0001: { code: "U0001", description: "Barramento CAN de alta velocidade — falha de comunicação", system: "Network/Comunicação", severity: "high" },
  U0100: { code: "U0100", description: "Perda de comunicação com a ECM/PCM", system: "Network/Comunicação", severity: "high", common: true },
  U0101: { code: "U0101", description: "Perda de comunicação com o módulo da transmissão (TCM)", system: "Network/Comunicação", severity: "high" },
  U0121: { code: "U0121", description: "Perda de comunicação com o módulo do ABS", system: "Network/Comunicação", severity: "high" },
  U0140: { code: "U0140", description: "Perda de comunicação com o módulo de controle de carroceria (BCM)", system: "Network/Comunicação", severity: "medium" },
  U0155: { code: "U0155", description: "Perda de comunicação com o painel de instrumentos", system: "Network/Comunicação", severity: "medium" },
};

export function getDtc(code: string): DtcEntry | undefined {
  return DTC_CATALOG[code.toUpperCase()];
}

export function describeDtc(code: string): { code: string; description: string; system: DtcSystem | "Desconhecido"; severity: DtcSeverity } {
  const entry = getDtc(code);
  if (entry) return entry;
  // Códigos não catalogados: deriva sistema do prefixo e marca como desconhecido.
  const c = code.toUpperCase();
  const isManufacturer = /^[PBCU]1/.test(c) || /^[PBCU][23]/.test(c);
  const system: DtcSystem | "Desconhecido" = "Desconhecido";
  return {
    code: c,
    description: isManufacturer
      ? "Código específico de fabricante — consulte manual técnico do veículo"
      : "Código sem descrição catalogada",
    system,
    severity: "medium",
  };
}

export function listDtcs(): DtcEntry[] {
  return Object.values(DTC_CATALOG);
}

// Parser puro de DTCs (Modo 03 / 07 / 0A) — SAE J2012 §B.
// Cada DTC ocupa 2 bytes:
//   - 2 bits altos do byte A definem a letra: 00=P, 01=C, 02=B, 03=U
//   - 2 bits seguintes do byte A = primeiro dígito (0..3)
//   - 4 bits baixos de A + byte B = 3 dígitos hex restantes
// Pares 00 00 são padding e devem ser ignorados.
export function parseDtcBytes(bytes: number[]): string[] {
  const codes: string[] = [];
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const a = bytes[i];
    const b = bytes[i + 1];
    if (a === 0 && b === 0) continue;
    const firstChar = ["P", "C", "B", "U"][(a >> 6) & 0x3];
    const secondChar = ((a >> 4) & 0x3).toString();
    const rest = (((a & 0x0f) << 8) | b).toString(16).toUpperCase().padStart(3, "0");
    codes.push(`${firstChar}${secondChar}${rest}`);
  }
  return Array.from(new Set(codes));
}

