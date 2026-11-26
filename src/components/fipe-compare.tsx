import { useQuery } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type FipeResp = {
  brandName: string;
  modelName: string;
  source: "fipe" | "fallback";
  reference?: string;
  prices: { year: number; label: string; price: number; fipeCode: string }[];
};

function fmtBRL(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function useFipe(brand?: string | null, model?: string | null, year?: number | null, sistema?: string | null) {
  const type =
    !sistema ? "eletrico" :
    sistema.toLowerCase().includes("phev") ? "phev" :
    sistema.toLowerCase().includes("hibr") ? "hibrido" : "eletrico";
  return useQuery<FipeResp>({
    queryKey: ["fipe-compare", brand, model, year, type],
    queryFn: async () => {
      const qs = new URLSearchParams({ brand: brand!, model: model!, year: String(year), type });
      const r = await fetch(`${BASE}/api/garage/fipe?${qs.toString()}`);
      if (!r.ok) throw new Error("fipe");
      return r.json();
    },
    enabled: !!brand && !!model && !!year,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}

function parseYear(year: string | number | null | undefined): number | null {
  if (year == null) return null;
  if (typeof year === "number") return Number.isFinite(year) ? year : null;
  // Handles "2024", "2025/2026", "2024-1" etc. Pick the largest 4-digit year.
  const matches = String(year).match(/\d{4}/g);
  if (!matches?.length) return null;
  const nums = matches.map(Number).filter(n => n >= 1990 && n <= 2100);
  if (!nums.length) return null;
  return Math.max(...nums);
}

function pickPrice(data: FipeResp | undefined, year: number | null | undefined): number | null {
  if (!data?.prices?.length) return null;
  if (year) {
    const exact = data.prices.find(p => p.year === year);
    if (exact) return exact.price;
  }
  return data.prices[0].price;
}

/** Small badge for listing cards. Renders nothing if FIPE unavailable / fallback. */
export function FipeCompareBadge({
  brand, model, year, sistema, preco,
}: { brand: string | null; model: string | null; year: string | number | null; sistema: string | null; preco: number | null }) {
  const yearN = parseYear(year);
  const { data } = useFipe(brand, model, yearN, sistema);
  if (!data || !preco) return null;
  const fipe = pickPrice(data, yearN);
  if (!fipe) return null;
  const isReal = data.source === "fipe";
  const ref = isReal ? "FIPE" : "média";
  const diff = ((preco - fipe) / fipe) * 100;
  const abs = Math.abs(diff);
  let cls = isReal
    ? "bg-amber-50 text-amber-700 border-amber-200"
    : "bg-slate-50 text-slate-600 border-slate-200";
  let txt = `Na ${ref}`;
  if (abs >= 3) {
    if (diff < 0) {
      cls = isReal ? "bg-green-50 text-green-700 border-green-200" : "bg-emerald-50 text-emerald-700 border-emerald-200";
      txt = `${abs.toFixed(0)}% abaixo da ${ref}`;
    } else {
      cls = isReal ? "bg-red-50 text-red-700 border-red-200" : "bg-rose-50 text-rose-700 border-rose-200";
      txt = `${abs.toFixed(0)}% acima da ${ref}`;
    }
  }
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${cls}`} title={`${isReal ? "FIPE" : "Estimativa de mercado"}: ${fmtBRL(fipe)}`}>
      💰 {txt}
    </span>
  );
}

/** Full block for detail page. */
export function FipeCompareBlock({
  brand, model, year, sistema, preco,
}: { brand: string | null; model: string | null; year: string | number | null; sistema: string | null; preco: number | null }) {
  const yearN = parseYear(year);
  const { data, isLoading } = useFipe(brand, model, yearN, sistema);
  if (isLoading) {
    return <div className="bg-gray-50 rounded-xl p-4 mb-4 text-xs text-gray-400">Consultando tabela FIPE...</div>;
  }
  if (!data || data.source !== "fipe") return null;
  const fipe = pickPrice(data, yearN);
  if (!fipe) return null;

  let cls = "bg-amber-50 border-amber-200 text-amber-800";
  let label = "Igual à FIPE";
  let arrow = "≈";
  if (preco) {
    const diff = ((preco - fipe) / fipe) * 100;
    const abs = Math.abs(diff);
    if (abs >= 3) {
      if (diff < 0) {
        cls = "bg-green-50 border-green-200 text-green-800";
        label = `${abs.toFixed(1)}% abaixo da FIPE`;
        arrow = "↓";
      } else {
        cls = "bg-red-50 border-red-200 text-red-800";
        label = `${abs.toFixed(1)}% acima da FIPE`;
        arrow = "↑";
      }
    }
  }

  return (
    <div className={`rounded-xl border p-4 mb-4 ${cls}`}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <p className="text-[10px] uppercase tracking-wider opacity-70 font-bold">Tabela FIPE</p>
          <p className="text-xl font-extrabold leading-tight">{fmtBRL(fipe)}</p>
          <p className="text-[11px] opacity-70 mt-0.5">{data.brandName} · {data.modelName}</p>
        </div>
        {preco && (
          <div className="text-right shrink-0">
            <span className="text-2xl font-extrabold leading-none">{arrow}</span>
            <p className="text-xs font-bold mt-1 leading-tight">{label}</p>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between pt-2 border-t border-current/10 text-[10px] opacity-70">
        <span>Código FIPE: <span className="font-mono font-semibold">{data.prices[0].fipeCode}</span></span>
        <span>Ano-modelo {data.prices[0].year}</span>
      </div>
    </div>
  );
}
