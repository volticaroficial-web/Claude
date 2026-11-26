export const SERVICES = [
  { slug: "mecanica-ev",  label: "Mecânica EV" },
  { slug: "eletrica",     label: "Elétrica" },
  { slug: "bateria-hv",   label: "Bateria HV" },
  { slug: "carregadores", label: "Carregadores" },
  { slug: "instalacoes",  label: "Instalações" },
  { slug: "diagnostico",  label: "Diagnóstico" },
  { slug: "hibridos",     label: "Híbridos" },
  { slug: "ar-condicionado",      label: "Ar Condicionado" },
  { slug: "limpeza-placa-solar",  label: "Limpeza de Placa Solar" },
  { slug: "eletrica-residencial", label: "Elétrica Residencial" },
  { slug: "desbloqueio-multimidia", label: "Desbloqueio de Multimídia" },
] as const;

export type ServiceSlug = (typeof SERVICES)[number]["slug"];

/** Convert a slug to its display label, falling back to the slug itself */
export function serviceLabel(slug: string): string {
  return SERVICES.find((s) => s.slug === slug)?.label ?? slug;
}
