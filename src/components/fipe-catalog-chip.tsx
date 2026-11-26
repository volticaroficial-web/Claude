import { useQuery } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type FipeResp = {
  brandName: string;
  modelName: string;
  source: "fipe" | "fallback" | "none" | "error";
  reference?: string;
  prices: { year: number; label: string; price: number; fipeCode: string }[];
};

/**
 * Chip compacto com o valor FIPE para uma versão do catálogo público.
 * Renderiza discretamente e some se o valor não estiver disponível — nunca
 * inventa preço. Uso: cards da etapa "versão" do modal de cadastro, e em
 * qualquer tela que liste versões do catálogo (marca / modelo / ano / tipo).
 */
export function FipeCatalogChip({
  brand, model, year, type, version, className,
}: {
  brand: string | null | undefined;
  model: string | null | undefined;
  year: number | null | undefined;
  type: string | null | undefined;
  version?: string | null;
  className?: string;
}) {
  const enabled = !!brand && !!model && !!year;
  const { data, isLoading } = useQuery<FipeResp>({
    queryKey: ["fipe-catalog", brand, model, year, type, version],
    queryFn: async () => {
      const qs = new URLSearchParams({
        brand: brand!, model: model!, year: String(year), type: type || "eletrico",
      });
      if (version) qs.set("version", version);
      const r = await fetch(`${BASE}/api/garage/fipe?${qs.toString()}`);
      if (!r.ok) throw new Error("fipe");
      return r.json();
    },
    enabled,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });

  if (!enabled) return null;
  if (isLoading) {
    return (
      <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md border border-gray-700 bg-gray-800/60 text-gray-500 ${className || ""}`}>
        💰 FIPE…
      </span>
    );
  }
  if (!data || data.source !== "fipe" || !data.prices?.length) return null;
  return (
    <span
      title={`Tabela FIPE · ${data.reference || ""} · Código ${data.prices[0].fipeCode}`}
      className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 ${className || ""}`}
    >
      💰 FIPE {data.prices[0].label}
    </span>
  );
}