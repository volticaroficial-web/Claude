/**
 * Estilo de direção → ajuste de autonomia.
 * A autonomia informada (catálogo/usuário) é tratada como referência de uso misto
 * a ~100 km/h na estrada. Acima disso o arrasto aerodinâmico (∝ v²) domina e o
 * consumo sobe; abaixo, cai. Fatores são ESTIMATIVAS conservadoras, não dado do fabricante.
 */
export type DrivingStyleId = "eco" | "normal" | "rapido" | "muito_rapido";

export const DRIVING_STYLES: ReadonlyArray<{ id: DrivingStyleId; label: string; speedKmh: number; factor: number }> = [
  { id: "eco", label: "Econômico", speedKmh: 80, factor: 1.1 },
  { id: "normal", label: "Normal", speedKmh: 100, factor: 1.0 },
  { id: "rapido", label: "Rápido", speedKmh: 120, factor: 0.85 },
  { id: "muito_rapido", label: "Muito rápido", speedKmh: 130, factor: 0.77 },
];

/** Reserva de segurança aplicada sobre a autonomia ajustada. */
export const SAFETY_MARGIN = 0.1;

export function styleById(id: DrivingStyleId) {
  return DRIVING_STYLES.find((s) => s.id === id) ?? DRIVING_STYLES[1]!;
}

/** Autonomia segura (100% → 0%) para o estilo, já descontada a margem. */
export function safeRangeKm(ratedRangeKm: number, style: DrivingStyleId): number {
  if (!Number.isFinite(ratedRangeKm) || ratedRangeKm <= 0) return 0;
  return Math.round(ratedRangeKm * styleById(style).factor * (1 - SAFETY_MARGIN));
}

/** km por kWh no estilo escolhido (sem margem, consumo esperado). */
export function kmPerKwh(ratedRangeKm: number, batteryKwh: number, style: DrivingStyleId): number {
  if (!(ratedRangeKm > 0) || !(batteryKwh > 0)) return 0;
  return (ratedRangeKm * styleById(style).factor) / batteryKwh;
}
