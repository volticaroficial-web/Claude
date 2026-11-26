export type Candidate = { id: number; km: number; powerKw: number | null; detourKm: number; compatible: boolean };

/**
 * Sugere uma sequência de recargas. Não escolhe só pelo mais próximo: pondera avanço na
 * rota, potência e desvio, sempre mantendo a reserva. Retorna ok=false quando há trecho sem posto.
 */
export function suggestStops(p: {
  totalKm: number; startPct: number; reservePct: number; chargeToPct: number; kmPerPct: number; candidates: Candidate[];
}): { ids: number[]; ok: boolean } {
  const ids: number[] = [];
  let pos = 0;
  let soc = p.startPct;
  const pool = p.candidates.filter((c) => c.compatible).sort((a, b) => a.km - b.km);
  for (let guard = 0; guard < 10; guard++) {
    const reach = Math.max(0, (soc - p.reservePct) * p.kmPerPct);
    if (p.totalKm - pos <= reach) return { ids, ok: true };
    const options = pool.filter((c) => c.km > pos + 1 && c.km <= pos + reach && !ids.includes(c.id));
    if (!options.length) return { ids, ok: false };
    const score = (c: Candidate) =>
      ((c.km - pos) / reach) * 0.5 + (Math.min(c.powerKw ?? 0, 150) / 150) * 0.35 - Math.min(c.detourKm, 10) / 10 * 0.15;
    const best = options.reduce((a, b) => (score(b) > score(a) ? b : a));
    ids.push(best.id);
    soc = soc - (best.km - pos) / p.kmPerPct;
    soc = Math.max(soc, p.chargeToPct);
    pos = best.km;
  }
  return { ids, ok: false };
}
