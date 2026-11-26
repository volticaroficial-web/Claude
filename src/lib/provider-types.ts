import { Zap, Plug, Sun, Snowflake, Sparkles, Home, MoreHorizontal } from "lucide-react";

export type ProviderTypeId =
  | "oficina"
  | "instalador_carregador"
  | "instalacao_solar"
  | "instalador_ar_condicionado"
  | "limpeza_solar"
  | "eletrica_residencial"
  | "desbloqueio_multimidia"
  | "outro";

export interface ProviderTypeMeta {
  id: ProviderTypeId;
  label: string;
  short: string;
  emoji: string;
  hex: string;
  badgeClass: string;
  adminBadgeClass: string;
}

export const PROVIDER_TYPES: Record<ProviderTypeId, ProviderTypeMeta> = {
  oficina: {
    id: "oficina", label: "Oficina", short: "Oficina", emoji: "🔧",
    hex: "#22c55e",
    badgeClass: "bg-green-500 hover:bg-green-600",
    adminBadgeClass: "bg-green-100 text-green-700",
  },
  instalador_carregador: {
    id: "instalador_carregador", label: "Instalador de Carregador", short: "Carregadores", emoji: "⚡",
    hex: "#3b82f6",
    badgeClass: "bg-yellow-500 hover:bg-yellow-600",
    adminBadgeClass: "bg-yellow-100 text-yellow-700",
  },
  instalacao_solar: {
    id: "instalacao_solar", label: "Instalação Solar", short: "Energia Solar", emoji: "☀️",
    hex: "#f97316",
    badgeClass: "bg-orange-500 hover:bg-orange-600",
    adminBadgeClass: "bg-orange-100 text-orange-700",
  },
  instalador_ar_condicionado: {
    id: "instalador_ar_condicionado", label: "Instalador de Ar Condicionado", short: "Ar Condicionado", emoji: "❄️",
    hex: "#0ea5e9",
    badgeClass: "bg-sky-500 hover:bg-sky-600",
    adminBadgeClass: "bg-sky-100 text-sky-700",
  },
  limpeza_solar: {
    id: "limpeza_solar", label: "Limpeza de Placa Solar", short: "Limpeza Solar", emoji: "🧽",
    hex: "#eab308",
    badgeClass: "bg-amber-500 hover:bg-amber-600",
    adminBadgeClass: "bg-amber-100 text-amber-700",
  },
  eletrica_residencial: {
    id: "eletrica_residencial", label: "Elétrica Residencial", short: "Elétrica Residencial", emoji: "🏠",
    hex: "#a855f7",
    badgeClass: "bg-purple-500 hover:bg-purple-600",
    adminBadgeClass: "bg-purple-100 text-purple-700",
  },
  desbloqueio_multimidia: {
    id: "desbloqueio_multimidia", label: "Desbloqueio de Multimídia", short: "Multimídia", emoji: "📺",
    hex: "#ec4899",
    badgeClass: "bg-pink-500 hover:bg-pink-600",
    adminBadgeClass: "bg-pink-100 text-pink-700",
  },
  outro: {
    id: "outro", label: "Outro Serviço", short: "Outro", emoji: "🛠️",
    hex: "#64748b",
    badgeClass: "bg-slate-500 hover:bg-slate-600",
    adminBadgeClass: "bg-slate-100 text-slate-700",
  },
};

export function providerMeta(type?: string | null): ProviderTypeMeta {
  return PROVIDER_TYPES[(type as ProviderTypeId)] ?? PROVIDER_TYPES.oficina;
}

export type ServiceSubType =
  | "carregador"
  | "solar"
  | "ambos"
  | "ar-condicionado"
  | "limpeza-solar"
  | "eletrica-residencial"
  | "desbloqueio-multimidia"
  | "outro";

export interface ServiceSubOption {
  id: ServiceSubType;
  providerType: ProviderTypeId;
  serviceTypes: string[];
  title: string;
  desc: string;
}

export const SERVICE_SUB_OPTIONS: ServiceSubOption[] = [
  {
    id: "carregador", providerType: "instalador_carregador",
    serviceTypes: ["carregadores", "instalacoes"],
    title: "Instalação de Carregadores",
    desc: "Wallbox, EVSE, eletropostos — instalação e manutenção de carregadores para veículos elétricos",
  },
  {
    id: "solar", providerType: "instalacao_solar",
    serviceTypes: ["instalacoes"],
    title: "Instalação de Painéis Solares",
    desc: "Energia fotovoltaica para residências, comércio e indústria",
  },
  {
    id: "ambos", providerType: "instalador_carregador",
    serviceTypes: ["carregadores", "instalacoes"],
    title: "Carregadores + Painéis Solares",
    desc: "Ofereço ambos os serviços: instalação de carregadores e energia solar",
  },
  {
    id: "ar-condicionado", providerType: "instalador_ar_condicionado",
    serviceTypes: ["ar-condicionado", "instalacoes"],
    title: "Instalação de Ar Condicionado",
    desc: "Instalação, manutenção e higienização de ar condicionado residencial e comercial",
  },
  {
    id: "limpeza-solar", providerType: "limpeza_solar",
    serviceTypes: ["limpeza-placa-solar"],
    title: "Limpeza de Placa Solar",
    desc: "Limpeza e manutenção preventiva de painéis fotovoltaicos para maximizar geração",
  },
  {
    id: "eletrica-residencial", providerType: "eletrica_residencial",
    serviceTypes: ["eletrica-residencial", "eletrica"],
    title: "Elétrica Residencial",
    desc: "Instalações e manutenções elétricas residenciais e prediais",
  },
  {
    id: "desbloqueio-multimidia", providerType: "desbloqueio_multimidia",
    serviceTypes: ["desbloqueio-multimidia"],
    title: "Desbloqueio de Multimídia",
    desc: "Desbloqueio, atualização e espelhamento de centrais multimídia de fábrica",
  },
  {
    id: "outro", providerType: "outro",
    serviceTypes: ["outros"],
    title: "Outros Serviços",
    desc: "Outros tipos de serviços não listados acima",
  },
];
