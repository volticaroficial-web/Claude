import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Layout } from "@/components/layout";
import {
  Search, X, ExternalLink, Tag, ChevronLeft, ChevronRight,
  SlidersHorizontal, AlertCircle, Zap, ShoppingCart,
  Star, Package, ChevronDown, ArrowLeft, Flame, Sparkles,
  Bolt, Wrench, Weight, BarChart2,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ── LocalStorage cache (mantém a última versão para mostrar instantaneamente) ──
const LS_VERSION = "v1";
const LS_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias
function lsRead<T>(key: string): T | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(`loja:${LS_VERSION}:${key}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { t: number; d: T };
    if (!parsed || typeof parsed.t !== "number") return undefined;
    if (Date.now() - parsed.t > LS_MAX_AGE_MS) return undefined;
    return parsed.d;
  } catch { return undefined; }
}
function lsWrite<T>(key: string, data: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `loja:${LS_VERSION}:${key}`,
      JSON.stringify({ t: Date.now(), d: data }),
    );
  } catch { /* quota cheia: ignora */ }
}

// ── Types ──────────────────────────────────────────────────────────────────────
interface Produto {
  id: number;
  name: string;
  slug: string;
  permalink: string;
  price: number | null;
  regularPrice: number | null;
  salePrice: number | null;
  onSale: boolean;
  inStock: boolean;
  stockQuantity: number | null;
  shortDescription: string | null;
  description: string | null;
  shortDescriptionHtml: string | null;
  descriptionHtml: string | null;
  thumbnail: string | null;
  image: string | null;
  gallery: string[];
  allImages: string[];
  categories: { id: number; name: string; slug: string }[];
  averageRating: number | null;
  ratingCount: number;
  sku: string | null;
  weight: string | null;
  type: string;
  attributes: { name: string; slug: string; options: string[]; variation?: boolean; visible?: boolean }[];
}

interface Variation {
  id: number;
  price: number | null;
  regularPrice: number | null;
  salePrice: number | null;
  inStock: boolean;
  stockQuantity: number | null;
  // attributes may include both slug ("pa_cor") and name ("Cor"); we match by either.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  attributes: { slug: string; name?: string; option: string }[];
}

interface Categoria {
  id: number;
  name: string;
  slug: string;
  count: number;
}


// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtPreco(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * WooCommerce term slugification: mirrors WordPress sanitize_title().
 * Product attribute options come as display labels ("3.6kW"); variation
 * attributes come back as WC slugs ("3-6kw"). We slugify before comparing.
 */
function wcSlug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Strip script tags and inline event handlers to prevent XSS from WooCommerce HTML */
function sanitizeHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/\s+on\w+="[^"]*"/gi, "")
    .replace(/\s+on\w+='[^']*'/gi, "")
    .replace(/javascript:/gi, "");
}

function discountPct(p: Produto): number {
  if (!p.onSale || !p.regularPrice || !p.price) return 0;
  return Math.round((1 - p.price / p.regularPrice) * 100);
}

const CAT_ICONS: Record<string, string> = {
  carregadores: "⚡", pneus: "🛞", ferramentas: "🔧", acessorios: "✨",
  conectores: "🔌", compressor: "💨", "reparo-pneu": "🩹", portatil: "🔋",
  wallbox: "🏠", scanner: "🔍", "camera-de-re": "📷", rastreador: "📡",
  estetica: "🎨", eletricas: "⚙️", pecas: "🔩",
};

// ── Dual-filter constants ──────────────────────────────────────────────────────
const MAIN_CATS = [
  { slug: "", label: "Tudo", emoji: "🛒" },
  { slug: "carregadores", label: "Carregadores", emoji: "⚡" },
  { slug: "pneus", label: "Pneus", emoji: "🛞" },
  { slug: "ferramentas", label: "Ferramentas", emoji: "🔧" },
  { slug: "acessorios", label: "Acessórios", emoji: "✨" },
  { slug: "camera-de-re", label: "Câmeras", emoji: "📷" },
  { slug: "rastreador", label: "Rastreadores", emoji: "📡" },
];

const DUAL_SUBCATS: Record<string, { label: string; slug: string }[]> = {
  "": [
    { label: "Wallbox", slug: "wallbox" },
    { label: "Portátil", slug: "portatil" },
    { label: "Scanner OBD", slug: "scanner" },
    { label: "Compressor", slug: "compressor" },
    { label: "Câmera de Ré", slug: "camera-de-re" },
    { label: "Reparo Pneu", slug: "reparo-pneu" },
    { label: "Conectores", slug: "conectores" },
  ],
  carregadores: [
    { label: "Wallbox", slug: "wallbox" },
    { label: "Portátil", slug: "portatil" },
    { label: "Conectores", slug: "conectores" },
  ],
  pneus: [
    { label: "Reparo de Pneu", slug: "reparo-pneu" },
  ],
  ferramentas: [
    { label: "Scanner OBD", slug: "scanner" },
    { label: "Compressor", slug: "compressor" },
    { label: "Câmera Endoscópica", slug: "camera-endoscopica" },
  ],
  acessorios: [
    { label: "Conectores", slug: "conectores" },
  ],
};

// ── Stars ─────────────────────────────────────────────────────────────────────
function Stars({ rating, count }: { rating: number; count: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex">
        {[1, 2, 3, 4, 5].map(s => (
          <Star key={s} className={`w-3.5 h-3.5 ${s <= Math.round(rating) ? "fill-yellow-400 text-yellow-400" : "text-gray-200"}`} />
        ))}
      </div>
      <span className="text-xs text-gray-500">{rating.toFixed(1)}{count > 0 ? ` (${count})` : ""}</span>
    </div>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────
function SkeletonCard({ wide = false }: { wide?: boolean }) {
  return (
    <div className={`bg-white rounded-2xl overflow-hidden border border-gray-100 animate-pulse shrink-0 ${wide ? "w-44" : "w-full"}`}>
      <div className="aspect-square bg-gray-100" />
      <div className="p-3 space-y-2">
        <div className="h-3 bg-gray-100 rounded w-4/5" />
        <div className="h-3 bg-gray-100 rounded w-3/5" />
        <div className="h-4 bg-gray-100 rounded w-2/5" />
      </div>
    </div>
  );
}

// ── Carousel Card (compact, for horizontal scroll) ────────────────────────────
function CarouselCard({ produto, onSelect }: { produto: Produto; onSelect: (p: Produto) => void }) {
  const pct = discountPct(produto);
  const imgCount = (produto.allImages ?? []).length;
  return (
    <div
      onClick={() => onSelect(produto)}
      className="group shrink-0 w-44 sm:w-48 bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-[#00c853]/40 hover:shadow-lg transition-all duration-200 cursor-pointer flex flex-col"
    >
      <div className="relative aspect-square overflow-hidden bg-gray-50">
        {produto.thumbnail || produto.image ? (
          <img
            src={produto.thumbnail ?? produto.image ?? ""}
            alt={produto.name}
            className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center opacity-20 p-5">
            <img src="/logo-voltcar.png" alt="" className="w-full object-contain" />
          </div>
        )}
        {pct > 0 && (
          <span className="absolute top-2 left-2 bg-gray-900/75 backdrop-blur-sm text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
            -{pct}%
          </span>
        )}
        {!produto.inStock && (
          <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
            <span className="bg-gray-600 text-white text-[10px] font-semibold px-2 py-0.5 rounded-md">Sem estoque</span>
          </div>
        )}
        {imgCount > 1 && produto.inStock && (
          <span className="absolute bottom-1.5 right-1.5 bg-black/30 backdrop-blur-sm text-white text-[9px] px-1.5 py-0.5 rounded-md">
            📷 {imgCount}
          </span>
        )}
      </div>
      <div className="p-3 flex flex-col flex-1 gap-1">
        <p className="text-xs font-semibold text-gray-800 leading-tight line-clamp-2">{produto.name}</p>
        <div className="mt-auto pt-1">
          {pct > 0 && produto.regularPrice ? (
            <>
              <p className="text-[10px] text-gray-400 line-through">{fmtPreco(produto.regularPrice)}</p>
              <p className="text-sm font-extrabold text-[#00c853]">{fmtPreco(produto.price!)}</p>
            </>
          ) : produto.price ? (
            <p className="text-sm font-extrabold text-gray-900">{fmtPreco(produto.price)}</p>
          ) : (
            <p className="text-xs text-gray-400 italic">Consulte</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Carousel Section ──────────────────────────────────────────────────────────
interface CarouselConfig {
  id: string;
  label: string;
  icon: React.ReactNode;
  iconBg: string;         // tailwind bg classes for icon pill
  iconColor: string;      // tailwind text color for icon
  produtos: Produto[];
  catSlug?: string;
}

function CarouselSection({ cfg, onSelect, onSeeAll }: {
  cfg: CarouselConfig;
  onSelect: (p: Produto) => void;
  onSeeAll?: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 8);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    checkScroll();
    el.addEventListener("scroll", checkScroll, { passive: true });
    window.addEventListener("resize", checkScroll);
    return () => { el.removeEventListener("scroll", checkScroll); window.removeEventListener("resize", checkScroll); };
  }, [checkScroll, cfg.produtos.length]);

  function scroll(dir: "left" | "right") {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "left" ? -360 : 360, behavior: "smooth" });
  }

  if (cfg.produtos.length === 0) return null;

  return (
    <div className="mb-8">
      {/* Header — clean, minimal */}
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${cfg.iconBg}`}>
            <span className={cfg.iconColor}>{cfg.icon}</span>
          </div>
          <h2 className="font-bold text-gray-900 text-base tracking-tight">{cfg.label}</h2>
          <span className="text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
            {cfg.produtos.length}
          </span>
        </div>
        {onSeeAll && (
          <button onClick={onSeeAll}
            className="text-xs font-semibold text-gray-400 flex items-center gap-0.5 hover:text-[#00c853] transition-colors">
            Ver todos <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Scroll area */}
      <div className="relative">
        {canLeft && (
          <button onClick={() => scroll("left")}
            className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white shadow-lg border border-gray-100 flex items-center justify-center text-gray-700 hover:bg-gray-50 transition-colors -translate-x-1/2">
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
        {canRight && (
          <button onClick={() => scroll("right")}
            className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white shadow-lg border border-gray-100 flex items-center justify-center text-gray-700 hover:bg-gray-50 transition-colors translate-x-1/2">
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
        <div
          ref={scrollRef}
          className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide scroll-smooth px-0.5"
          style={{ scrollSnapType: "x mandatory" }}
        >
          {cfg.produtos.map(p => (
            <div key={p.id} style={{ scrollSnapAlign: "start" }}>
              <CarouselCard produto={p} onSelect={onSelect} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Product Detail Modal ──────────────────────────────────────────────────────
function ProdutoModal({ produto, onClose }: { produto: Produto; onClose: () => void }) {
  const [imgIdx, setImgIdx] = useState(0);
  const allImgs = produto.allImages ?? (produto.image ? [produto.image] : []);
  const imgs = allImgs.length > 0 ? allImgs : produto.image ? [produto.image] : [];
  const pct = discountPct(produto);

  const varAttrs = useMemo(
    () => (produto.attributes ?? []).filter(a => a.options.length > 0 && (a.variation ?? true)),
    [produto.attributes],
  );
  const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>(
    () => Object.fromEntries(varAttrs.map(a => [a.slug, a.options[0] ?? ""])),
  );
  const { data: variations = [] } = useQuery<Variation[]>({
    queryKey: ["loja-variations", produto.id],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/loja/products/${produto.id}/variations`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data: unknown = await response.json();
      return Array.isArray(data) ? data as Variation[] : [];
    },
    enabled: produto.type === "variable",
    staleTime: 10 * 60 * 1000,
  });

  /**
   * Match selected option against a variation attribute option.
   * - Taxonomy attrs (pa_*): WC stores option as slug, so slugify the selected value.
   * - Custom attrs: WC stores option as the raw display value (same as product options).
   */
  const matchOption = useCallback((attrSlug: string, selected: string, variationOption: string): boolean => {
    if (!selected) return true;
    if (selected === variationOption) return true;
    if (selected.toLowerCase() === variationOption.toLowerCase()) return true;
    // Taxonomy attrs: WC stores option as slug
    if (wcSlug(selected) === variationOption) return true;
    return false;
  }, []);

  // Find the variation attribute matching a given product attribute (by slug OR name)
  const findVarAttr = useCallback((va: Variation["attributes"], productAttr: { slug: string; name: string }) => {
    return va.find(a =>
      a.slug === productAttr.slug ||
      a.name === productAttr.name ||
      (a.slug && productAttr.slug && a.slug.toLowerCase() === productAttr.slug.toLowerCase()) ||
      (a.name && productAttr.name && a.name.toLowerCase() === productAttr.name.toLowerCase())
    );
  }, []);

  const currentVariation = useMemo(() =>
    variations.find(v =>
      varAttrs.every(pa => {
        const va = findVarAttr(v.attributes, pa);
        if (!va) return false;
        const selected = selectedAttrs[pa.slug] ?? "";
        return matchOption(pa.slug, selected, va.option);
      })
    ) ?? null,
    [variations, varAttrs, selectedAttrs, matchOption, findVarAttr],
  );

  // Real inStock + stockQuantity: use variation when loaded, fall back to product
  const inStock = variations.length > 0
    ? (currentVariation?.inStock ?? false)
    : produto.inStock;

  const stockQty = currentVariation?.stockQuantity ?? produto.stockQuantity ?? null;

  const optionPriceRange = useCallback((attrSlug: string, opt: string): string | null => {
    if (!variations.length) return null;
    const productAttr = varAttrs.find(a => a.slug === attrSlug);
    if (!productAttr) return null;
    const prices = variations
      .filter(v => {
        const va = findVarAttr(v.attributes, productAttr);
        return va && matchOption(attrSlug, opt, va.option);
      })
      .map(v => v.price)
      .filter((p): p is number => p !== null);
    if (!prices.length) return null;
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return min === max ? fmtPreco(min) : `${fmtPreco(min)} – ${fmtPreco(max)}`;
  }, [variations, varAttrs, matchOption, findVarAttr]);

  // Returns true if ALL variations for this option are out of stock
  const isOptionOutOfStock = useCallback((attrSlug: string, opt: string): boolean => {
    if (!variations.length) return false;
    const productAttr = varAttrs.find(a => a.slug === attrSlug);
    if (!productAttr) return false;
    const matching = variations.filter(v => {
      const va = findVarAttr(v.attributes, productAttr);
      return va && matchOption(attrSlug, opt, va.option);
    });
    return matching.length > 0 && matching.every(v => !v.inStock);
  }, [variations, varAttrs, matchOption, findVarAttr]);

  const buyUrl = useMemo(() => {
    if (!varAttrs.length) return produto.permalink;
    const params = varAttrs
      .filter(a => selectedAttrs[a.slug])
      .map(a => {
        const val = selectedAttrs[a.slug];
        const encoded = a.slug.startsWith("pa_") ? wcSlug(val) : encodeURIComponent(val);
        return `attribute_${a.slug}=${encoded}`;
      })
      .join("&");
    return params ? `${produto.permalink}?${params}` : produto.permalink;
  }, [selectedAttrs, produto.permalink, varAttrs]);

  // Human-readable selected variation label (e.g. "3.6kW · Preto")
  const selectedLabel = useMemo(() =>
    varAttrs.map(a => selectedAttrs[a.slug]).filter(Boolean).join(" · "),
    [varAttrs, selectedAttrs],
  );

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && imgs.length > 1) setImgIdx(i => (i + 1) % imgs.length);
      if (e.key === "ArrowLeft" && imgs.length > 1) setImgIdx(i => (i - 1 + imgs.length) % imgs.length);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [imgs.length, onClose]);

  return (
    <div className="product-modal-viewport fixed inset-0 z-[6000] flex items-end justify-center sm:items-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/65" />

      <div
        className="relative h-full w-full overflow-y-auto overscroll-contain bg-white pb-[calc(env(safe-area-inset-bottom)+16px)] sm:mx-4 sm:h-auto sm:max-h-[92dvh] sm:max-w-2xl sm:rounded-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* ── Sticky top bar ── */}
        <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 bg-white/95 backdrop-blur-sm border-b border-gray-100">
          <button onClick={onClose} className="flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Voltar
          </button>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-gray-800 truncate">{produto.name}</p>
          </div>
        </div>

        {/* ── Gallery ── */}
        <div className="bg-gray-50 relative">
          {imgs.length > 0 ? (
            <>
              <div className="relative">
                <img
                  src={imgs[imgIdx]}
                  alt={produto.name}
                  className="w-full aspect-square object-contain p-6 max-h-[340px]"
                  decoding="async"
                />
                {imgs.length > 1 && (
                  <>
                    <button onClick={() => setImgIdx(i => (i - 1 + imgs.length) % imgs.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 shadow border border-gray-100 flex items-center justify-center text-gray-700 hover:bg-white transition-colors">
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button onClick={() => setImgIdx(i => (i + 1) % imgs.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 shadow border border-gray-100 flex items-center justify-center text-gray-700 hover:bg-white transition-colors">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                      {imgs.map((_, i) => (
                        <button key={i} onClick={() => setImgIdx(i)}
                          className={`w-2 h-2 rounded-full transition-all ${i === imgIdx ? "bg-[#00c853] scale-125" : "bg-gray-300"}`} />
                      ))}
                    </div>
                  </>
                )}
                {pct > 0 && (
                  <span className="absolute top-3 left-3 bg-[#00c853] text-white text-xs font-extrabold px-2.5 py-1 rounded-full shadow-md">
                    -{pct}% OFF
                  </span>
                )}
              </div>
              {imgs.length > 1 && (
                <div className="flex gap-2 px-4 pb-3 overflow-x-auto scrollbar-hide">
                  {imgs.map((src, i) => (
                    <button key={i} onClick={() => setImgIdx(i)}
                      className={`shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 transition-all ${i === imgIdx ? "border-[#00c853]" : "border-transparent opacity-50 hover:opacity-80"}`}>
                      <img src={src} alt="" className="w-full h-full object-contain bg-white" />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="aspect-square flex items-center justify-center opacity-15 p-12">
              <img src="/logo-voltcar.png" alt="" className="w-full object-contain" />
            </div>
          )}
        </div>

        {/* ── Product Info ── */}
        <div className="px-5 py-5 space-y-5">

          {/* Categories */}
          {produto.categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {produto.categories.map(c => (
                <span key={c.id} className="text-xs px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 font-medium">
                  {CAT_ICONS[c.slug] ?? "📦"} {c.name}
                </span>
              ))}
            </div>
          )}

          {/* Name */}
          <h1 className="text-xl font-extrabold text-gray-900 leading-tight">{produto.name}</h1>

          {/* Stock badge — logo abaixo do título */}
          {(() => {
            const qty = stockQty != null && stockQty > 0 ? stockQty : null;
            return (
              <div className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                inStock
                  ? qty != null && qty <= 5
                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-gray-100 text-gray-400 border border-gray-200"
              }`}>
                <Package className="w-3.5 h-3.5" />
                {inStock
                  ? qty != null
                    ? qty <= 5
                      ? `Restam ${qty} unidade${qty !== 1 ? "s" : ""}`
                      : `Em estoque (${qty})`
                    : "Em estoque"
                  : "Sem estoque"}
              </div>
            );
          })()}

          {/* Rating */}
          {produto.averageRating && produto.averageRating > 0 && (
            <Stars rating={produto.averageRating} count={produto.ratingCount} />
          )}

          {/* Price block — shows variation price when one is selected */}
          <div className="bg-gray-50 rounded-2xl p-4">
            {(() => {
              const price    = currentVariation?.price        ?? produto.price;
              const regular  = currentVariation?.regularPrice ?? produto.regularPrice;
              const varPct   = price && regular && regular > price
                ? Math.round((1 - price / regular) * 100)
                : pct;
              if (varPct > 0 && regular && price) return (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400 text-sm line-through">{fmtPreco(regular)}</span>
                    <span className="text-xs bg-[#00c853] text-white font-bold px-2 py-0.5 rounded-full">-{varPct}%</span>
                  </div>
                  <p className="text-3xl font-extrabold text-[#00c853]">{fmtPreco(price)}</p>
                  <p className="text-sm text-gray-500">
                    Você economiza <span className="font-bold text-[#00c853]">{fmtPreco(regular - price)}</span>
                  </p>
                </div>
              );
              if (price) return (
                <p className="text-3xl font-extrabold text-gray-900">{fmtPreco(price)}</p>
              );
              return <p className="text-gray-400 italic text-sm">Selecione uma opção para ver o preço</p>;
            })()}
          </div>

          {/* ── Variation selectors ── */}
          {varAttrs.length > 0 && (
            <div className="space-y-3">
              {varAttrs.map(attr => (
                <div key={attr.slug}>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">{attr.name}</p>
                  <div className="flex flex-wrap gap-2">
                    {attr.options.map(opt => {
                      const active  = selectedAttrs[attr.slug] === opt;
                      const soldOut = isOptionOutOfStock(attr.slug, opt);
                      return (
                        <button
                          key={opt}
                          onClick={() => setSelectedAttrs(s => ({ ...s, [attr.slug]: opt }))}
                          disabled={soldOut}
                          className={`relative flex flex-col items-center px-3.5 py-2 rounded-xl border-2 transition-all duration-150 ${
                            soldOut
                              ? "border-gray-100 bg-gray-50 opacity-50 cursor-not-allowed"
                              : active
                                ? "border-[#00c853] bg-[#00c853]/10"
                                : "border-gray-200 bg-white hover:border-gray-300"
                          }`}
                        >
                          <span className={`text-sm font-semibold leading-tight ${
                            soldOut ? "text-gray-400 line-through" : active ? "text-[#00c853]" : "text-gray-800"
                          }`}>
                            {opt}
                          </span>
                          {soldOut && (
                            <span className="text-[10px] text-gray-400 mt-0.5">Esgotado</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Buy button (top) ── */}
          <a
            href={inStock ? buyUrl : "#"}
            target={inStock ? "_blank" : undefined}
            rel="noopener noreferrer"
            onClick={!inStock ? e => e.preventDefault() : undefined}
            className={`w-full flex flex-col items-center justify-center gap-0.5 py-3.5 rounded-2xl text-base font-extrabold transition-all duration-200 shadow-sm ${
              inStock
                ? "bg-[#00e676] hover:bg-[#00c853] text-gray-900 hover:shadow-lg active:scale-[0.98]"
                : "bg-gray-100 text-gray-400 cursor-not-allowed"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ShoppingCart className="w-5 h-5" />
              {inStock ? "Comprar na Loja VoltiCar" : "Opção indisponível"}
              {inStock && <ExternalLink className="w-4 h-4 opacity-50" />}
            </span>
          </a>

          {/* Meta — SKU e peso */}
          {(produto.sku || produto.weight) && (
            <div className="flex flex-wrap gap-3">
              {produto.sku && (
                <div className="flex items-center gap-1.5 text-sm text-gray-400">
                  <BarChart2 className="w-4 h-4" /> SKU: {produto.sku}
                </div>
              )}
              {produto.weight && (
                <div className="flex items-center gap-1.5 text-sm text-gray-400">
                  <Weight className="w-4 h-4" /> {produto.weight} kg
                </div>
              )}
            </div>
          )}

          {/* Short description */}
          {produto.shortDescriptionHtml && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Sobre o produto</h3>
              <div
                className="text-sm text-gray-700 leading-relaxed prose prose-sm max-w-none [&_p]:mb-2 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:pl-4 [&_li]:mb-1"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(produto.shortDescriptionHtml) }}
              />
            </div>
          )}

          {/* Full description */}
          {produto.descriptionHtml && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Descrição completa</h3>
              <div
                className="text-sm text-gray-600 leading-relaxed prose prose-sm max-w-none [&_h3]:font-bold [&_h3]:text-gray-800 [&_h3]:mb-2 [&_p]:mb-3 [&_hr]:my-4 [&_ul]:list-disc [&_ul]:pl-4 [&_li]:mb-1 [&_strong]:font-semibold [&_table]:w-full [&_table]:text-xs [&_td]:py-1 [&_td]:px-2 [&_tr]:border-b [&_tr]:border-gray-100"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(produto.descriptionHtml) }}
              />
            </div>
          )}

          {/* ── BUY BUTTON — always last ── */}
          <div className="pt-4 border-t border-gray-100 space-y-3">
            <a
              href={inStock ? buyUrl : "#"}
              target={inStock ? "_blank" : undefined}
              rel="noopener noreferrer"
              onClick={!inStock ? e => e.preventDefault() : undefined}
              className={`w-full flex flex-col items-center justify-center gap-0.5 py-4 rounded-2xl text-base font-extrabold transition-all duration-200 shadow-md ${
                inStock
                  ? "bg-[#00e676] hover:bg-[#00c853] text-gray-900 hover:shadow-lg active:scale-[0.98]"
                  : "bg-gray-100 text-gray-400 cursor-not-allowed"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <ShoppingCart className="w-5 h-5" />
                {inStock ? "Comprar na Loja VoltiCar" : "Opção indisponível"}
                {inStock && <ExternalLink className="w-4 h-4 opacity-50" />}
              </span>
            </a>
            <p className="text-xs text-center text-gray-400">
              Você será redirecionado para <strong>loja.volticar.com.br</strong> para finalizar sua compra com segurança.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Grid Card (for filtered views) ───────────────────────────────────────────
function GridCard({ produto, onSelect }: { produto: Produto; onSelect: (p: Produto) => void }) {
  const pct = discountPct(produto);
  return (
    <div
      onClick={() => onSelect(produto)}
      className="group bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-[#00c853]/30 hover:shadow-lg transition-all duration-200 flex flex-col cursor-pointer"
    >
      <div className="relative aspect-square overflow-hidden bg-gray-50">
        {produto.thumbnail || produto.image ? (
          <img
            src={produto.thumbnail ?? produto.image ?? ""}
            alt={produto.name}
            className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center opacity-20 p-6">
            <img src="/logo-voltcar.png" alt="" className="w-full object-contain" />
          </div>
        )}
        {pct > 0 && (
          <span className="absolute top-2 left-2 bg-gray-900/75 backdrop-blur-sm text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
            -{pct}%
          </span>
        )}
        {!produto.inStock && (
          <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
            <span className="bg-gray-600 text-white text-xs font-semibold px-3 py-1 rounded-md">Sem estoque</span>
          </div>
        )}
      </div>
      <div className="p-3 flex flex-col flex-1 gap-1.5">
        <p className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2">{produto.name}</p>
        {produto.categories.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {produto.categories.slice(0, 2).map(c => (
              <span key={c.id} className="text-[10px] px-1.5 py-0.5 rounded-md bg-gray-50 border border-gray-100 text-gray-500">
                {c.name}
              </span>
            ))}
          </div>
        )}
        <div className="mt-auto pt-1">
          {pct > 0 && produto.regularPrice ? (
            <>
              <p className="text-[10px] text-gray-400 line-through">{fmtPreco(produto.regularPrice)}</p>
              <p className="font-extrabold text-[#00c853] text-base">{fmtPreco(produto.price!)}</p>
            </>
          ) : produto.price ? (
            <p className="font-extrabold text-gray-900 text-base">{fmtPreco(produto.price)}</p>
          ) : (
            <p className="text-gray-400 text-sm italic">Consulte</p>
          )}
        </div>
        <button
          onClick={e => { e.stopPropagation(); onSelect(produto); }}
          className="mt-1 w-full py-2.5 rounded-xl text-sm font-bold bg-gray-900 hover:bg-gray-700 text-white transition-colors"
        >
          Ver detalhes
        </button>
      </div>
    </div>
  );
}

// ── Home View — curated carousels ─────────────────────────────────────────────
function HomeView({ todos, categories, onSelect, onCategorySelect }: {
  todos: Produto[];
  categories: Categoria[];
  onSelect: (p: Produto) => void;
  onCategorySelect: (slug: string) => void;
}) {
  const sections = useMemo((): CarouselConfig[] => {
    const result: CarouselConfig[] = [];

    // Maiores Descontos
    const onSale = todos
      .filter(p => p.onSale && p.regularPrice && p.price)
      .sort((a, b) => discountPct(b) - discountPct(a))
      .slice(0, 20);
    if (onSale.length > 0) {
      result.push({
        id: "desconto",
        label: "Maiores Descontos",
        icon: <Flame className="w-4 h-4" />,
        iconBg: "bg-red-50",
        iconColor: "text-red-500",
        produtos: onSale,
      });
    }

    // Carregadores & Wallbox
    const carregadores = todos.filter(p =>
      p.categories.some(c => c.slug === "carregadores" || c.slug === "wallbox" || c.slug === "portatil")
    ).slice(0, 20);
    if (carregadores.length > 0) {
      result.push({
        id: "carregadores",
        label: "Carregadores & Wallbox",
        icon: <Bolt className="w-4 h-4" />,
        iconBg: "bg-emerald-50",
        iconColor: "text-emerald-600",
        produtos: carregadores,
        catSlug: "carregadores",
      });
    }

    // Pneus
    const pneus = todos.filter(p => p.categories.some(c => c.slug === "pneus" || c.slug === "reparo-pneu")).slice(0, 20);
    if (pneus.length > 0) {
      result.push({
        id: "pneus",
        label: "Pneus & Borrachas",
        icon: <span className="text-base">🛞</span>,
        iconBg: "bg-slate-100",
        iconColor: "text-slate-700",
        produtos: pneus,
        catSlug: "pneus",
      });
    }

    // Ferramentas & Diagnóstico
    const ferramentas = todos.filter(p =>
      p.categories.some(c => c.slug === "ferramentas" || c.slug === "scanner" || c.slug === "compressor")
    ).slice(0, 20);
    if (ferramentas.length > 0) {
      result.push({
        id: "ferramentas",
        label: "Ferramentas & Diagnóstico",
        icon: <Wrench className="w-4 h-4" />,
        iconBg: "bg-gray-100",
        iconColor: "text-gray-600",
        produtos: ferramentas,
        catSlug: "ferramentas",
      });
    }

    // Acessórios & Conectores
    const acessorios = todos.filter(p =>
      p.categories.some(c => c.slug === "acessorios" || c.slug === "conectores" || c.slug === "estetica" || c.slug === "rastreador")
    ).slice(0, 20);
    if (acessorios.length > 0) {
      result.push({
        id: "acessorios",
        label: "Acessórios & Conectores",
        icon: <Sparkles className="w-4 h-4" />,
        iconBg: "bg-violet-50",
        iconColor: "text-violet-500",
        produtos: acessorios,
        catSlug: "acessorios",
      });
    }

    // Câmeras & Rastreadores
    const cameras = todos.filter(p =>
      p.categories.some(c => c.slug === "camera-de-re" || c.slug === "rastreador")
    ).slice(0, 20);
    if (cameras.length >= 2) {
      result.push({
        id: "cameras",
        label: "Câmeras & Rastreadores",
        icon: <span className="text-base">📷</span>,
        iconBg: "bg-sky-50",
        iconColor: "text-sky-600",
        produtos: cameras,
      });
    }

    return result;
  }, [todos]);

  if (todos.length === 0) return null;

  return (
    <div>
      {sections.map(cfg => (
        <CarouselSection
          key={cfg.id}
          cfg={cfg}
          onSelect={onSelect}
          onSeeAll={cfg.catSlug ? () => onCategorySelect(cfg.catSlug!) : undefined}
        />
      ))}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function LojaVolticar() {
  const { user } = useAuth();
  const initialSearch =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("busca") || ""
      : "";
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [mainCat, setMainCat] = useState<string>("");
  const [selectedProduct, setSelectedProduct] = useState<Produto | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function selectMainCat(slug: string) {
    setMainCat(slug);
    setSelectedCategory(slug);
  }

  function selectSubCat(slug: string) {
    setSelectedCategory(slug);
  }

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(search), 350);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [search]);

  // Categories — cache local para exibir instantaneamente; revalida em segundo plano
  const { data: categories = [] } = useQuery<Categoria[]>({
    queryKey: ["loja", "categories"],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/loja/categories`);
      const payload: unknown = r.ok ? await r.json() : [];
      const data = Array.isArray(payload) ? payload as Categoria[] : [];
      lsWrite("categories", data);
      return data;
    },
    initialData: () => lsRead<Categoria[]>("categories"),
    staleTime: 10 * 60 * 1000,
    refetchOnMount: "always",
  });
  const featuredCats = useMemo(() => categories.slice(0, 12), [categories]);

  // All products (carrosséis da home) — cache local + revalidação em segundo plano
  const { data: allData, isLoading: loadingAll, isError: isErrorAll } = useQuery<{ total: number; results: Produto[] }>({
    queryKey: ["loja", "products", ""],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/loja/products`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const payload: unknown = await r.json();
      const data = payload && typeof payload === "object" && Array.isArray((payload as { results?: unknown }).results)
        ? payload as { total: number; results: Produto[] }
        : { total: 0, results: [] };
      lsWrite("products:all", data);
      return data;
    },
    initialData: () => lsRead<{ total: number; results: Produto[] }>("products:all"),
    staleTime: 5 * 60 * 1000,
    refetchOnMount: "always",
    retry: 1,
  });
  const todosOsProdutos = allData?.results ?? [];

  // Filtered products (busca/categoria/veículo ativos)
  const hasFilters = !!debouncedSearch || !!selectedCategory;
  const queryString = useMemo(() => {
    const p: Record<string, string> = {};
    if (debouncedSearch) p.search = debouncedSearch;
    if (selectedCategory) p.category = selectedCategory;
    return new URLSearchParams(p).toString();
  }, [debouncedSearch, selectedCategory]);

  const { data: filteredData, isLoading: loadingFiltered, isError: isErrorFiltered } = useQuery<{ total: number; results: Produto[] }>({
    queryKey: ["loja", "products", queryString],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/loja/products?${queryString}`);
      if (!r.ok) throw new Error(`${r.status}`);
      const payload: unknown = await r.json();
      const data = payload && typeof payload === "object" && Array.isArray((payload as { results?: unknown }).results)
        ? payload as { total: number; results: Produto[] }
        : { total: 0, results: [] };
      lsWrite(`products:f:${queryString}`, data);
      return data;
    },
    initialData: () => (hasFilters ? lsRead<{ total: number; results: Produto[] }>(`products:f:${queryString}`) : undefined),
    enabled: hasFilters,
    staleTime: 5 * 60 * 1000,
    refetchOnMount: "always",
    placeholderData: prev => prev,
    retry: 1,
  });

  const filtered = filteredData?.results ?? [];
  const total = hasFilters ? (filteredData?.total ?? 0) : (allData?.total ?? 0);
  const isLoading = hasFilters ? loadingFiltered : loadingAll;
  const isError = hasFilters ? isErrorFiltered : isErrorAll;

  function clearAll() {
    setSearch(""); setDebouncedSearch(""); setSelectedCategory(""); setMainCat("");
  }

  return (
    <Layout>
      {selectedProduct && (
        <ProdutoModal produto={selectedProduct} onClose={() => setSelectedProduct(null)} />
      )}

      <div className="min-h-screen bg-gray-50">

        {/* ── HERO ── */}
        <div className="bg-white border-b border-gray-100">
          <div className="max-w-2xl mx-auto px-4 pt-8 pb-7 text-center">

            {/* Badge */}
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00c853] uppercase tracking-widest bg-[#00e676]/10 px-3 py-1 rounded-full border border-[#00e676]/30 mb-4">
              <ShoppingCart className="w-3 h-3" /> Loja VoltiCar
            </div>

            <h1 className="fluid-3xl font-extrabold text-gray-900 leading-tight mb-2">
              Seja bem-vindo à <span className="text-[#00c853]">única loja</span> dedicada exclusivamente para{" "}
              <span className="text-[#00c853]">Veículos Elétricos e Híbridos</span>
            </h1>
            <p className="text-gray-500 text-sm leading-relaxed mb-5">
              Peças, acessórios, carregadores, pneus e muito mais — tudo escolhido para o seu veículo do futuro.
              {total > 0 && <span className="font-semibold text-gray-700"> {total} produtos disponíveis.</span>}
            </p>

            <div className="flex items-center justify-center gap-3 mb-5">
              <a href="https://loja.volticar.com.br" target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-gray-900 text-white font-semibold px-4 py-2.5 rounded-xl text-sm hover:bg-gray-700 transition-colors">
                <ExternalLink className="w-3.5 h-3.5" /> Loja completa
              </a>
            </div>

            {/* Search */}
            <div className="relative max-w-xl mx-auto">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar carregador, pneu, acessório…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-11 pr-10 py-3.5 rounded-2xl border border-gray-200 bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-[#00e676]/50 focus:border-[#00c853] focus:bg-white transition-all placeholder:text-gray-400"
              />
              {search && (
                <button onClick={() => { setSearch(""); setDebouncedSearch(""); }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── DUAL FILTER ── sticky below hero */}
        <div className="bg-white border-b border-gray-200 sticky top-0 z-20">
          {/* Row 1: Main category tabs */}
          <div className="flex overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            {MAIN_CATS.map(cat => {
              const isActive = mainCat === cat.slug;
              return (
                <button
                  key={cat.slug}
                  onClick={() => selectMainCat(cat.slug)}
                  className="flex-shrink-0 flex flex-col items-center gap-0.5 px-4 pb-3 pt-2.5 border-b-2 transition-all duration-150"
                  style={{
                    borderBottomColor: isActive ? "#00c853" : "transparent",
                    color: isActive ? "#00c853" : "#6b7280",
                  }}
                >
                  <span className="text-lg leading-none">{cat.emoji}</span>
                  <span className="text-[10px] font-semibold whitespace-nowrap">{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Row 2: Sub-category pills */}
          {(DUAL_SUBCATS[mainCat] ?? []).length > 0 && (
            <div className="flex gap-2 overflow-x-auto px-3 py-2" style={{ scrollbarWidth: "none" }}>
              {(DUAL_SUBCATS[mainCat] ?? []).map(sub => {
                const isActive = selectedCategory === sub.slug;
                return (
                  <button
                    key={sub.slug}
                    onClick={() => selectSubCat(isActive ? mainCat : sub.slug)}
                    className="flex-shrink-0 px-3 py-1 rounded-full text-xs font-semibold border transition-all"
                    style={{
                      backgroundColor: isActive ? "#00c853" : "#fff",
                      color: isActive ? "#fff" : "#6b7280",
                      borderColor: isActive ? "#00c853" : "#e5e7eb",
                    }}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="max-w-7xl mx-auto px-4 py-6">

          {/* Active filter tags */}
          {hasFilters && (
            <div className="flex flex-wrap gap-2 mb-5">
              {debouncedSearch && (
                <span className="flex items-center gap-1 text-xs bg-[#00e676]/20 border border-[#00c853]/30 text-gray-700 px-2.5 py-1 rounded-full font-medium">
                  <Search className="w-3 h-3" /> "{debouncedSearch}"
                  <button onClick={() => { setSearch(""); setDebouncedSearch(""); }} className="ml-1"><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedCategory && (
                <span className="flex items-center gap-1 text-xs bg-[#00e676]/20 border border-[#00c853]/30 text-gray-700 px-2.5 py-1 rounded-full font-medium">
                  <Tag className="w-3 h-3" /> {featuredCats.find(c => c.slug === selectedCategory)?.name ?? selectedCategory}
                  <button onClick={() => setSelectedCategory("")} className="ml-1"><X className="w-3 h-3" /></button>
                </span>
              )}
              <span className="text-xs text-gray-400 self-center ml-1">{total} produto{total !== 1 ? "s" : ""}</span>
            </div>
          )}

          {/* ── Error ── */}
          {isError && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <AlertCircle className="w-12 h-12 text-gray-300 mb-3" />
              <h3 className="font-semibold text-gray-500 mb-1">Loja temporariamente indisponível</h3>
              <a href="https://loja.volticar.com.br" target="_blank" rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-[#00c853] text-sm font-semibold hover:underline">
                <ExternalLink className="w-3.5 h-3.5" /> Acessar loja.volticar.com.br
              </a>
            </div>
          )}

          {/* ── Loading ── */}
          {isLoading && !isError && !hasFilters && (
            <div className="space-y-8">
              {[...Array(3)].map((_, i) => (
                <div key={i}>
                  <div className="h-16 bg-gray-200 rounded-2xl animate-pulse mb-3" />
                  <div className="flex gap-3 overflow-hidden">
                    {[...Array(5)].map((_, j) => <SkeletonCard key={j} wide />)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── HOME VIEW — carousels ── */}
          {!isLoading && !isError && !hasFilters && (
            <HomeView
              todos={todosOsProdutos}
              categories={categories}
              onSelect={setSelectedProduct}
              onCategorySelect={setSelectedCategory}
            />
          )}

          {/* ── FILTERED VIEW — grid ── */}
          {!isError && hasFilters && (
            <>
              {isLoading && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                  {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
                </div>
              )}

              {!isLoading && filtered.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <ShoppingCart className="w-12 h-12 text-gray-200 mb-3" />
                  <h3 className="font-semibold text-gray-500 mb-1">Nenhum produto encontrado</h3>
                  <p className="text-gray-400 text-sm max-w-xs">Tente remover algum filtro ou buscar por outro termo.</p>
                  <button onClick={clearAll} className="mt-4 text-[#00c853] text-sm font-semibold hover:underline">
                    Limpar filtros
                  </button>
                </div>
              )}

              {!isLoading && filtered.length > 0 && (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                    {filtered.map(p => <GridCard key={p.id} produto={p} onSelect={setSelectedProduct} />)}
                  </div>
                  <div className="mt-10 text-center">
                    <a href={selectedCategory ? `https://loja.volticar.com.br/categoria-produto/${selectedCategory}/` : "https://loja.volticar.com.br"}
                      target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 bg-gray-900 hover:bg-gray-700 text-white font-semibold px-6 py-3 rounded-xl text-sm transition-colors">
                      <ShoppingCart className="w-4 h-4" />
                      Ver catálogo completo na loja VoltiCar
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
