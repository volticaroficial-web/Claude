export type PlateInfo = {
  rotacao: string;
  rotacaoDays: string;
  licenciamentoMes: string;
  isValid: boolean;
};

const OLD_PLATE_RE = /^[A-Z]{3}\d{4}$/;
const MERCOSUL_PLATE_RE = /^[A-Z]{3}\d[A-Z]\d{2}$/;

function toPlateDigit(char: string): string {
  const map: Record<string, string> = {
    O: "0",
    Q: "0",
    D: "0",
    I: "1",
    L: "1",
    S: "5",
    B: "8",
  };
  return map[char] ?? char;
}

export function normalizePlateForLookup(raw: string): string {
  const clean = raw.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 7);
  if (clean.length !== 7) return clean;
  if (OLD_PLATE_RE.test(clean) || MERCOSUL_PLATE_RE.test(clean)) return clean;

  const oldCandidate = `${clean.slice(0, 3)}${clean.slice(3).split("").map(toPlateDigit).join("")}`;
  if (/^[A-Z]{3}[O0QDIILSB]{4}$/.test(clean) && OLD_PLATE_RE.test(oldCandidate)) return oldCandidate;

  const mercosulCandidate = `${clean.slice(0, 3)}${toPlateDigit(clean[3])}${clean[4]}${toPlateDigit(clean[5])}${toPlateDigit(clean[6])}`;
  if (MERCOSUL_PLATE_RE.test(mercosulCandidate)) return mercosulCandidate;

  if (OLD_PLATE_RE.test(oldCandidate)) return oldCandidate;
  return clean;
}

export function isValidBrazilPlate(raw: string): boolean {
  const clean = normalizePlateForLookup(raw);
  return OLD_PLATE_RE.test(clean) || MERCOSUL_PLATE_RE.test(clean);
}

function getLastDigit(plate: string): number | null {
  const clean = normalizePlateForLookup(plate);
  for (let i = clean.length - 1; i >= 0; i--) {
    const d = parseInt(clean[i]);
    if (!isNaN(d)) return d;
  }
  return null;
}

export function getPlateInfo(plate: string): PlateInfo | null {
  const clean = normalizePlateForLookup(plate);
  if (clean.length < 7) return null;

  const d = getLastDigit(plate);
  if (d === null) return null;

  const rotacaoMap: Record<number, { day: string; full: string }> = {
    1: { day: "2ª feira", full: "Segunda-feira (7h–10h e 17h–20h)" },
    2: { day: "2ª feira", full: "Segunda-feira (7h–10h e 17h–20h)" },
    3: { day: "3ª feira", full: "Terça-feira (7h–10h e 17h–20h)" },
    4: { day: "3ª feira", full: "Terça-feira (7h–10h e 17h–20h)" },
    5: { day: "4ª feira", full: "Quarta-feira (7h–10h e 17h–20h)" },
    6: { day: "4ª feira", full: "Quarta-feira (7h–10h e 17h–20h)" },
    7: { day: "5ª feira", full: "Quinta-feira (7h–10h e 17h–20h)" },
    8: { day: "5ª feira", full: "Quinta-feira (7h–10h e 17h–20h)" },
    9: { day: "6ª feira", full: "Sexta-feira (7h–10h e 17h–20h)" },
    0: { day: "6ª feira", full: "Sexta-feira (7h–10h e 17h–20h)" },
  };

  const licenciamentoMap: Record<number, string> = {
    1: "Janeiro",
    2: "Fevereiro",
    3: "Março",
    4: "Abril",
    5: "Maio",
    6: "Junho",
    7: "Julho",
    8: "Agosto",
    9: "Setembro",
    0: "Outubro/Novembro",
  };

  const rotacao = rotacaoMap[d];
  return {
    rotacao: rotacao.day,
    rotacaoDays: rotacao.full,
    licenciamentoMes: licenciamentoMap[d],
    isValid: true,
  };
}

export function isRotacaoDayToday(plate: string): boolean {
  const info = getPlateInfo(plate);
  if (!info) return false;
  const today = new Date().getDay();
  const map: Record<string, number[]> = {
    "2ª feira": [1],
    "3ª feira": [2],
    "4ª feira": [3],
    "5ª feira": [4],
    "6ª feira": [5],
  };
  return (map[info.rotacao] ?? []).includes(today);
}
