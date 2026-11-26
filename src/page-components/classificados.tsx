import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import {
  Heart, MapPin, Zap, ChevronDown, X, ArrowRight,
  Navigation, Loader2, Car, ChevronLeft, ChevronRight,
  SlidersHorizontal, RefreshCw, PlusCircle, MessageCircle,
  Shield, Search, FileSearch, CheckCircle2
} from "lucide-react";
import { VehicleReportCard } from "@/components/vehicle-report-card";
import { useListingFavorites } from "@/hooks/use-listing-favorites";


const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const PAGE_SIZE = 12;
const SHOWCASE_INTERVAL = 10000; // rotate every 10s

// Module-level cache — survives navigation (component unmount/remount)
const listingCache = new Map<string, { results: Veiculo[]; total: number; ts: number }>();
const CACHE_STALE_MS = 5 * 60 * 1000; // 5 min before silent background refresh
const SS_KEY = "voltcar_classificados_cache_v3_vehica";

// Restore cache from sessionStorage on module load (survives page reload)
try {
  if (typeof window === "undefined") throw new Error("storage unavailable during SSR");
  // Clear all previous cache versions to remove stale WooCommerce data
  ["voltcar_classificados_cache_v1", "voltcar_classificados_cache_v2"].forEach((k) => {
    try { sessionStorage.removeItem(k); } catch {}
  });
  const stored = sessionStorage.getItem(SS_KEY);
  if (stored) {
    const parsed = JSON.parse(stored) as Record<string, { results: Veiculo[]; total: number; ts: number }>;
    for (const [k, v] of Object.entries(parsed)) listingCache.set(k, v);
  }
} catch { /* noop */ }

function persistCache() {
  try {
    if (typeof window === "undefined") return;
    const obj: Record<string, unknown> = {};
    listingCache.forEach((v, k) => { obj[k] = v; });
    sessionStorage.setItem(SS_KEY, JSON.stringify(obj));
  } catch { /* noop */ }
}

interface Veiculo {
  id: number; nome: string; slug: string; url: string;
  marca: string | null; modelo: string | null; ano: string | null;
  sistema: string | null; cambio: string | null; quilometragem: number | null;
  cor: string | null; categoria: string | null; tracao: string | null;
  preco: number | null; cidade: string; estado: string;
  thumbnail: string | null; galeria: string[]; destaque: boolean;
  vendedor: { id: number; nome: string } | null;
  whatsapp: string | null;
}

const SISTEMAS = ["Todos", "Elétrico", "Híbrido", "PHEV"];
const CATEGORIAS = [
  { label: "Todos", icon: "⚡" },
  { label: "SUV", icon: "🚙" },
  { label: "Hatchback", icon: "🚗" },
  { label: "Sedan", icon: "🚘" },
  { label: "Picape", icon: "🛻" },
  { label: "Utilitário", icon: "🚐" },
];

function fmtPreco(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtKm(n: number) { return `${n.toLocaleString("pt-BR")} km`; }

function SistemaBadge({ sistema, size = "sm" }: { sistema: string | null; size?: "xs" | "sm" }) {
  if (!sistema) return null;
  const s = sistema.toLowerCase();
  const cls = size === "xs"
    ? "inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
    : "inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0";
  if (s === "elétrico" || s === "eletrico")
    return <span className={`${cls} bg-green-100 text-green-700 border border-green-200`}><Zap className="w-2.5 h-2.5" />Elétrico</span>;
  if (s.includes("híbrido") || s.includes("hibrido"))
    return <span className={`${cls} bg-blue-100 text-blue-700 border border-blue-200`}>🔋 Híbrido</span>;
  return <span className={`${cls} bg-purple-100 text-purple-700 border border-purple-200`}>🔌 PHEV</span>;
}

// ── Small card for showcase grid ──
function ShowcaseSmallCard({ car, onClick }: { car: Veiculo; onClick: () => void }) {
  return (
    <div onClick={onClick}
      className="group relative bg-white rounded-xl overflow-hidden border border-gray-100 hover:border-primary/30 hover:shadow-md cursor-pointer transition-all duration-200 flex gap-0">
      <div className="relative w-[72px] sm:w-20 shrink-0 overflow-hidden bg-gray-100">
        {car.thumbnail
          ? <img src={car.thumbnail} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
          : <div className="w-full h-full flex items-center justify-center text-gray-200"><Car className="w-5 h-5" /></div>
        }
        {car.destaque && <span className="absolute top-1 left-1 w-4 h-4 rounded-full bg-primary flex items-center justify-center text-[8px] text-white font-bold">★</span>}
      </div>
      <div className="p-2 flex-1 min-w-0 flex flex-col justify-center">
        <p className="font-bold text-gray-900 text-xs leading-tight line-clamp-1">{car.marca} {car.modelo}</p>
        <p className="text-gray-400 text-[10px] mb-0.5 truncate">{car.ano}{car.cidade ? ` · ${car.cidade}` : ""}</p>
        <div className="flex items-center justify-between gap-1">
          <span className="font-extrabold text-primary text-xs">{car.preco ? fmtPreco(car.preco) : "Consultar"}</span>
          <SistemaBadge sistema={car.sistema} size="xs" />
        </div>
      </div>
    </div>
  );
}

// ── Large hero card for showcase ──
// Altura fixa (não depende do aspect-ratio da imagem) — garante que o
// CTA "Anunciar" abaixo do showcase nunca seja empurrado pra fora da tela
// quando a foto do veículo é mais alta/larga que o esperado.
function ShowcaseHeroCard({ car, onClick }: { car: Veiculo; onClick: () => void }) {
  return (
    <div onClick={onClick}
      className="group relative rounded-2xl overflow-hidden cursor-pointer bg-gray-900 h-[240px] sm:h-full">
      {car.thumbnail
        ? <img src={car.thumbnail} alt={car.nome} className="absolute inset-0 w-full h-full object-cover group-hover:scale-103 transition-transform duration-700" loading="lazy" />
        : <div className="absolute inset-0 flex items-center justify-center text-gray-600"><Car className="w-16 h-16" /></div>
      }
      {/* gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      {car.destaque && (
        <span className="absolute top-3 left-3 text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-primary text-primary-foreground shadow-lg">⭐ DESTAQUE</span>
      )}
      {car.galeria.length > 1 && (
        <span className="absolute top-3 right-3 bg-black/50 backdrop-blur text-white text-[10px] px-2 py-0.5 rounded-full">📷 {car.galeria.length}</span>
      )}
      <div className="absolute bottom-0 left-0 right-0 p-4">
        <SistemaBadge sistema={car.sistema} />
        <h3 className="font-extrabold text-white fluid-lg leading-tight mt-1 drop-shadow-sm title-clip-2">
          {car.marca} {car.modelo}
        </h3>
        <p className="text-white/70 text-xs mb-2">{car.ano}{car.cor ? ` · ${car.cor}` : ""}{car.cidade ? ` · ${car.cidade}` : ""}</p>
        <div className="flex items-center justify-between">
          <span className="text-xl font-extrabold text-white drop-shadow">
            {car.preco ? fmtPreco(car.preco) : "Consultar"}
          </span>
          {car.quilometragem !== null && (
            <span className="text-[11px] text-white/70 bg-white/10 backdrop-blur-sm px-2 py-0.5 rounded-full">
              🛣 {fmtKm(car.quilometragem)}
            </span>
          )}
        </div>

      </div>
    </div>
  );
}

// ── Regular listing card ──
function VeiculoCard({ car, onClick }: { car: Veiculo; onClick: () => void }) {
  const { isFavorite, toggle } = useListingFavorites();
  const liked = isFavorite(car.id);
  return (
    <div onClick={onClick}
      className="group bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-primary/30 hover:shadow-lg cursor-pointer transition-all duration-200 flex flex-col">
      <div className="relative aspect-[4/3] overflow-hidden bg-gray-100">
        {car.thumbnail
          ? <img src={car.thumbnail} alt={car.nome} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
          : <div className="w-full h-full flex items-center justify-center text-gray-200"><Car className="w-10 h-10" /></div>
        }
        <button onClick={(e) => { e.stopPropagation(); toggle(car.id); }}
          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm hover:scale-110 transition-transform active:scale-95">
          <Heart className={`w-3.5 h-3.5 ${liked ? "fill-red-500 text-red-500" : "text-gray-400"}`} />
        </button>
        {car.destaque && (
          <span className="absolute top-2 left-2 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-primary text-primary-foreground shadow">⭐ DESTAQUE</span>
        )}
        {car.galeria.length > 1 && (
          <span className="absolute bottom-2 right-2 bg-black/50 backdrop-blur-sm text-white text-[10px] px-1.5 py-0.5 rounded-md">📷 {car.galeria.length}</span>
        )}
        {car.whatsapp && (
          <span className="absolute bottom-2 left-2 bg-[#25D366]/90 backdrop-blur-sm text-white text-[10px] px-1.5 py-0.5 rounded-md flex items-center gap-0.5 font-semibold">
            <MessageCircle className="w-2.5 h-2.5" /> WhatsApp
          </span>
        )}
      </div>
      <div className="p-2.5 sm:p-3 flex flex-col flex-1">
        <h3 className="font-bold text-gray-900 text-sm leading-tight line-clamp-1 mb-0.5">{car.marca} {car.modelo}</h3>
        <div className="flex items-center justify-between gap-1 mb-1.5">
          <p className="text-gray-400 text-xs truncate">{car.ano}{car.cor ? ` · ${car.cor}` : ""}</p>
          <SistemaBadge sistema={car.sistema} />
        </div>
        <div className="flex flex-wrap gap-1 mb-2 flex-1">
          {car.quilometragem !== null && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-lg bg-gray-50 border border-gray-100 text-gray-500">🛣 {fmtKm(car.quilometragem)}</span>
          )}
          {car.cidade && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-lg bg-gray-50 border border-gray-100 text-gray-500 flex items-center gap-0.5">
              <MapPin className="w-2.5 h-2.5" />{car.cidade}
            </span>
          )}
        </div>
        <div className="font-extrabold text-primary text-sm sm:text-base mt-auto">
          {car.preco ? fmtPreco(car.preco) : "Consultar"}
        </div>
        
      </div>
    </div>
  );
}

// ── Showcase section with rotation ──
function VeiculosEmDestaque({ veiculos, onNavigate }: { veiculos: Veiculo[]; onNavigate: (id: number) => void }) {
  const pool = useMemo(() =>
    veiculos.filter(v => v.thumbnail).length >= 5
      ? veiculos.filter(v => v.thumbnail)
      : veiculos
  , [veiculos]);

  const [offset, setOffset] = useState(0);
  const [fading, setFading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const advance = useCallback((dir: 1 | -1 = 1) => {
    setFading(true);
    setTimeout(() => {
      setOffset(o => (o + dir * 5 + pool.length * 5) % pool.length);
      setFading(false);
    }, 250);
  }, [pool.length]);

  useEffect(() => {
    if (pool.length < 5) return;
    timerRef.current = setInterval(() => advance(1), SHOWCASE_INTERVAL);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [advance, pool.length]);

  if (pool.length === 0) return null;

  const getCard = (i: number) => pool[(offset + i) % pool.length];
  const hero = getCard(0);
  const smalls = [getCard(1), getCard(2), getCard(3), getCard(4)];

  return (
    <section className="mb-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="w-1 h-5 rounded-full bg-primary" />
          <h2 className="font-bold text-gray-900">Veículos em Destaque</h2>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">AO VIVO</span>
        </div>
        <div className="flex items-center gap-1.5">
          {/* dots */}
          <div className="hidden sm:flex gap-1 mr-2">
            {Array.from({ length: Math.min(Math.ceil(pool.length / 5), 6) }).map((_, i) => (
              <button key={i}
                onClick={() => { setFading(true); setTimeout(() => { setOffset(i * 5 % pool.length); setFading(false); }, 250); }}
                className={`w-1.5 h-1.5 rounded-full transition-all ${Math.floor(offset / 5) % Math.min(Math.ceil(pool.length / 5), 6) === i ? "bg-primary w-4" : "bg-gray-300"}`} />
            ))}
          </div>
          <button onClick={() => advance(-1)}
            className="w-7 h-7 rounded-full border border-gray-200 bg-white flex items-center justify-center hover:border-primary/40 hover:text-primary transition-all active:scale-95">
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => advance(1)}
            className="w-7 h-7 rounded-full border border-gray-200 bg-white flex items-center justify-center hover:border-primary/40 hover:text-primary transition-all active:scale-95">
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Layout: hero + 4 smalls */}
      <div className={`transition-opacity duration-250 ${fading ? "opacity-0" : "opacity-100"}`}>

        {/* Desktop: 1 hero left + 2x2 right */}
        <div className="hidden sm:grid grid-cols-[1fr_280px] lg:grid-cols-[1fr_320px] gap-3 h-[300px] lg:h-[340px]">
          <ShowcaseHeroCard car={hero} onClick={() => onNavigate(hero.id)} />
          <div className="grid grid-rows-2 grid-cols-1 gap-2.5">
            {smalls.slice(0, 4).map((car, i) => (
              <ShowcaseSmallCard key={`${car.id}-${i}`} car={car} onClick={() => onNavigate(car.id)} />
            ))}
          </div>
        </div>

        {/* Mobile: hero + horizontal scroll strip */}
        <div className="sm:hidden">
          <ShowcaseHeroCard car={hero} onClick={() => onNavigate(hero.id)} />
          <div className="flex gap-2.5 mt-2.5 overflow-x-auto scrollbar-hide pb-1">
            {smalls.map((car, i) => (
              <div key={`${car.id}-${i}`} className="flex-shrink-0 w-[200px]">
                <ShowcaseSmallCard car={car} onClick={() => onNavigate(car.id)} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Auto-rotate indicator */}
      <div className="flex items-center justify-center gap-1.5 mt-3">
        <RefreshCw className="w-3 h-3 text-gray-300 animate-spin" style={{ animationDuration: "3s" }} />
        <span className="text-[10px] text-gray-300">Atualizando automaticamente</span>
      </div>
    </section>
  );
}

// ── Main Page ──
export default function Classificados() {
  const [location, navigate] = useLocation();
  // Termo livre vindo da busca global (?busca=...)
  const [busca, setBusca] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("busca") ?? "";
  });
  // Initialise from cache immediately — no spinner on re-visit
  const [veiculos, setVeiculos] = useState<Veiculo[]>(() => {
    const defaultKey = new URLSearchParams({ page: "1", per_page: "200" }).toString();
    return listingCache.get(defaultKey)?.results ?? [];
  });
  const [total, setTotal] = useState<number>(() => {
    const defaultKey = new URLSearchParams({ page: "1", per_page: "200" }).toString();
    return listingCache.get(defaultKey)?.total ?? 0;
  });
  const [loading, setLoading] = useState<boolean>(() => {
    const defaultKey = new URLSearchParams({ page: "1", per_page: "200" }).toString();
    return !listingCache.has(defaultKey);
  });
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [showFilters, setShowFilters] = useState(false);

  const [cidade, setCidade] = useState("");
  const [sistema, setSistema] = useState("Todos");
  const [categoria, setCategoria] = useState("Todos");
  const [marca, setMarca] = useState("Todas");
  const [modelo, setModelo] = useState("Todos");
  const [precoMax, setPrecoMax] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [placaPromoOpen, setPlacaPromoOpen] = useState(false);
  const [placaInput, setPlacaInput] = useState("");
  const [placaConfirmada, setPlacaConfirmada] = useState("");
  const [geoLoading, setGeoLoading] = useState(false);
  const [showCitySuggestions, setShowCitySuggestions] = useState(false);

  // Mantém o campo sincronizado quando a URL muda (ex.: nova busca no cabeçalho)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("busca") ?? "";
    setBusca(q);
  }, [location]);

  // Consulta de placa oculta temporariamente — auto-abertura via ?placa= desabilitada

  // Cidades capturadas na primeira carga sem filtro (base fixa para autocomplete)
  const [allCidades, setAllCidades] = useState<string[]>([]);
  const hasPopulatedCidades = useRef(false);

  // Pool completo (não filtrado) — base para listas de marca/modelo
  const [poolVeiculos, setPoolVeiculos] = useState<Veiculo[]>([]);
  const hasPopulatedPool = useRef(false);

  // Reset modelo when marca changes
  useEffect(() => { setModelo("Todos"); }, [marca]);

  // Dynamic marca list from full pool (não some quando filtra por cidade)
  const marcas = useMemo(() => {
    const source = poolVeiculos.length > 0 ? poolVeiculos : veiculos;
    const set = new Set<string>();
    for (const v of source) { if (v.marca) set.add(v.marca); }
    return ["Todas", ...Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"))];
  }, [poolVeiculos, veiculos]);

  // Dynamic modelo list filtered by selected marca (a partir do pool completo)
  const modelos = useMemo(() => {
    const source = poolVeiculos.length > 0 ? poolVeiculos : veiculos;
    const set = new Set<string>();
    for (const v of source) {
      if ((marca === "Todas" || v.marca === marca) && v.modelo) set.add(v.modelo);
    }
    return ["Todos", ...Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"))];
  }, [poolVeiculos, veiculos, marca]);

  // City autocomplete — normaliza acentos em ambos os lados (ex: "sao paulo" → "São Paulo")
  function normalizeStr(s: string) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  // Captura cidades + pool completo apenas na 1ª carga sem filtro
  useEffect(() => {
    if (veiculos.length > 0 && !hasPopulatedCidades.current) {
      hasPopulatedCidades.current = true;
      const set = new Set<string>();
      for (const v of veiculos) {
        if (v.cidade) set.add(v.cidade);
        if (v.estado) set.add(v.estado);
      }
      setAllCidades(Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR")));
    }
    if (veiculos.length > 0 && !hasPopulatedPool.current && !cidade && marca === "Todas" && sistema === "Todos" && categoria === "Todos") {
      hasPopulatedPool.current = true;
      setPoolVeiculos(veiculos);
    }
  }, [veiculos, cidade, marca, sistema, categoria]);

  // Valida se uma string parece cidade/estado real (não endereço ou dado lixo)
  function isCidadeValida(s: string) {
    if (!s || s.length < 2) return false;
    if (/\d/.test(s)) return false; // tem dígito → endereço/número
    if (/^(Av\.|Avenida|Rua|R\.|Trav\.|Rod\.|Estrada|Al\.|Alameda)/i.test(s)) return false;
    if (s.includes(",") || s.includes("-") || s.includes("/")) return false;
    return true;
  }

  const cidadesFiltradas = useMemo(() => {
    const raw = allCidades.length > 0 ? allCidades : (() => {
      const set = new Set<string>();
      for (const v of veiculos) {
        if (v.cidade) set.add(v.cidade);
        if (v.estado) set.add(v.estado);
      }
      return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
    })();
    const base = raw.filter(isCidadeValida);
    if (!cidade || cidade.length < 1) return []; // só mostra quando digitar
    const q = normalizeStr(cidade);
    return base.filter(c => normalizeStr(c).includes(q)).slice(0, 8);
  }, [allCidades, veiculos, cidade]);

  const fetchData = useCallback(async (signal?: AbortSignal) => {
    const params = new URLSearchParams({ page: "1", per_page: "200" });
    if (sistema !== "Todos") params.set("sistema", sistema);
    if (marca !== "Todas") params.set("marca", marca);
    if (categoria !== "Todos") params.set("categoria", categoria);
    if (cidade) {
      // GPS preenche "Cidade, UF" — separa para filtrar corretamente
      const [c, uf] = cidade.split(",").map(s => s.trim()).filter(Boolean);
      if (c) params.set("cidade", c);
      if (uf) params.set("estado", uf);
    }

    const cacheKey = params.toString();
    const cached = listingCache.get(cacheKey);

    if (cached) {
      // Serve cache immediately — no spinner, instant navigation
      setVeiculos(cached.results);
      setTotal(cached.total);
      setVisibleCount(PAGE_SIZE);
      setLoading(false);
      // Skip network if still fresh
      if (Date.now() - cached.ts < CACHE_STALE_MS) return;
      // Otherwise fall through for silent background refresh
    } else {
      setLoading(true);
    }

    try {
      const r = await fetch(`${BASE}/api/classificados?${params}`, { signal });
      if (!r.ok) return;
      const data = await r.json();
      const results: Veiculo[] = data.results ?? [];
      const total: number = data.total ?? 0;
      listingCache.set(cacheKey, { results, total, ts: Date.now() });
      persistCache();
      setTotal(total);
      setVeiculos(results);
      setVisibleCount(PAGE_SIZE);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
    } finally {
      setLoading(false);
    }
  }, [sistema, marca, categoria, cidade]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchData(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchData]);

  async function detectLocation() {
    setGeoLoading(true);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 })
      );
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&format=json&accept-language=pt-BR`);
      const geo = await r.json();
      const city = geo.address?.city || geo.address?.town || geo.address?.municipality || "";
      if (city) setCidade(city);

    } catch {
      alert("Não foi possível obter sua localização.");
    } finally { setGeoLoading(false); }
  }

  const filtrados = useMemo(() => {
    let list = [...veiculos];
    const termos = busca
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().split(/\s+/).filter(Boolean);
    if (termos.length > 0) {
      list = list.filter(v => {
        const hay = [v.nome, v.marca, v.modelo, v.ano, v.sistema, v.categoria, v.cor, v.cidade, v.estado]
          .filter(Boolean).join(" ")
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        return termos.every(t => hay.includes(t));
      });
    }
    if (modelo !== "Todos") list = list.filter(v => v.modelo === modelo);
    if (precoMax) list = list.filter(v => v.preco !== null && v.preco <= Number(precoMax));
    // Fallback client-side: se a API não filtrar por categoria (case/acento), garantir aqui
    if (categoria !== "Todos") {
      const norm = (s: string | null | undefined) =>
        (s || "").toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const target = norm(categoria);
      const filtered = list.filter(v => norm(v.categoria).includes(target));
      // Só usa o fallback se a API não já filtrou (evita zerar quando ela filtrou certo)
      if (list.length === 0 || filtered.length > 0) list = filtered;
    }
    if (sortBy === "price_asc") list.sort((a, b) => (a.preco ?? 9e9) - (b.preco ?? 9e9));
    else if (sortBy === "price_desc") list.sort((a, b) => (b.preco ?? 0) - (a.preco ?? 0));
    else if (sortBy === "km_asc") list.sort((a, b) => (a.quilometragem ?? 9e9) - (b.quilometragem ?? 9e9));
    return list;
  }, [veiculos, modelo, precoMax, sortBy, categoria, busca]);

  const visiveis = filtrados.slice(0, visibleCount);
  const temFiltros = !!busca || sistema !== "Todos" || marca !== "Todas" || modelo !== "Todos" || precoMax || cidade || categoria !== "Todos";
  const showShowcase = !temFiltros && !loading && veiculos.length >= 5;

  function clearAll() {
    setBusca(""); setCidade(""); setSistema("Todos"); setMarca("Todas"); setModelo("Todos");
    setCategoria("Todos"); setPrecoMax(""); setSortBy("recent");
    if (typeof window !== "undefined" && window.location.search) navigate("/classificados");
  }

  return (
    <Layout>
      <div className="min-h-screen bg-gray-50">

        {/* ── HERO + SEARCH ── */}
        <div className="bg-white border-b border-gray-100 relative overflow-hidden">
          <div className="relative max-w-3xl mx-auto px-4 pt-2 pb-4 lg:pt-8 lg:pb-6 text-center">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary uppercase tracking-widest bg-primary/8 px-3 py-1 rounded-full border border-primary/20 mb-2 lg:mb-3">
              <Zap className="w-3 h-3" /> Marketplace de Veículos Elétricos
            </div>
            <h1 className="fluid-3xl font-extrabold text-gray-900 mb-1.5 leading-tight">
              Anuncie o seu Elétrico ou
              <span className="text-primary"> Híbrido na VoltiCar</span>
            </h1>
            <div className="flex items-center justify-center gap-3 mb-4 lg:mb-6 flex-wrap">
              <p className="text-gray-400 text-sm">
                {loading ? "Carregando anúncios..." : `${total || veiculos.length || "180+"} anúncios disponíveis em todo o Brasil`}
              </p>
              <a
                href="https://volticar.com.br/login-register/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground font-bold px-4 py-2 rounded-xl text-sm hover:opacity-90 transition-opacity shadow-sm whitespace-nowrap"
              >
                <PlusCircle className="w-4 h-4" /> Anunciar veículo
              </a>
            </div>

            {/* SEARCH CARD */}
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm text-left relative">
              {/* Row 0: Busca livre */}
              <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100">
                <Search className="w-4 h-4 text-gray-400 shrink-0" />
                <input
                  className="flex-1 text-sm outline-none bg-transparent placeholder-gray-400 min-w-0"
                  placeholder="Buscar por marca, modelo, ano..."
                  value={busca}
                  onChange={e => setBusca(e.target.value)}
                  aria-label="Buscar anúncios"
                />
                {busca && (
                  <button onClick={() => setBusca("")} aria-label="Limpar busca" className="text-gray-300 hover:text-gray-500">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {/* Row 1: Marca + Modelo */}
              <div className="grid grid-cols-2 divide-x divide-gray-100 border-b border-gray-100">
                <div className="p-3">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Marca</label>
                  <div className="relative">
                    <select value={marca} onChange={e => setMarca(e.target.value)}
                      className="w-full appearance-none text-sm font-semibold pr-6 text-gray-800 outline-none cursor-pointer bg-transparent">
                      {loading
                        ? <option>Carregando...</option>
                        : marcas.map(m => <option key={m}>{m}</option>)
                      }
                    </select>
                    <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                  </div>
                </div>
                <div className={`p-3 transition-opacity ${marca === "Todas" ? "opacity-50" : ""}`}>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Modelo {marca === "Todas" && <span className="text-gray-300 normal-case font-normal">(escolha a marca)</span>}
                  </label>
                  <div className="relative">
                    <select value={modelo} onChange={e => setModelo(e.target.value)}
                      disabled={marca === "Todas"}
                      className="w-full appearance-none text-sm font-semibold pr-6 text-gray-800 outline-none cursor-pointer bg-transparent disabled:cursor-not-allowed">
                      {modelos.map(m => <option key={m}>{m}</option>)}
                    </select>
                    <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Row 2: Cidade + quick filters */}
              <div className="flex items-center gap-0 divide-x divide-gray-100">
                {/* Cidade */}
                <div className="flex-1 min-w-0 relative">
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <input
                      className="flex-1 text-sm outline-none bg-transparent placeholder-gray-400 min-w-0"
                      placeholder="Cidade ou estado..."
                      value={cidade}
                      onChange={e => { setCidade(e.target.value); setShowCitySuggestions(e.target.value.length > 0); }}
                      onBlur={() => setTimeout(() => setShowCitySuggestions(false), 150)}
                    />
                    {cidade
                      ? <button onClick={() => { setCidade(""); setShowCitySuggestions(false); }} className="text-gray-300 hover:text-gray-500"><X className="w-3.5 h-3.5" /></button>
                      : <button onClick={detectLocation} disabled={geoLoading} className="text-gray-300 hover:text-primary transition-colors disabled:opacity-50">
                          {geoLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
                        </button>
                    }
                  </div>
                  {showCitySuggestions && cidadesFiltradas.length > 0 && (
                    <div className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-200 rounded-xl shadow-lg mt-1 overflow-hidden">
                      {cidadesFiltradas.map(c => (
                        <button
                          key={c}
                          onMouseDown={() => { setCidade(c); setShowCitySuggestions(false); }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-primary/5 flex items-center gap-2 border-b border-gray-50 last:border-0 text-gray-700"
                        >
                          <MapPin className="w-3 h-3 text-gray-300 shrink-0" />
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {/* Filtros extra toggle */}
                <button onClick={() => setShowFilters(f => !f)}
                  className={`px-3 py-2.5 flex items-center gap-1.5 text-xs font-semibold transition-colors shrink-0 ${showFilters ? "text-primary bg-primary/5" : "text-gray-500 hover:text-gray-800"}`}>
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Filtros</span>
                  {(sistema !== "Todos" || precoMax) && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                </button>
              </div>

              {/* Expandable extra filters */}
              {showFilters && (
                <div className="border-t border-gray-100 px-3 py-2.5 flex items-center gap-2 flex-wrap bg-gray-50/50">
                  <div className="relative">
                    <select value={sistema} onChange={e => setSistema(e.target.value)}
                      className="appearance-none text-xs font-medium pl-2.5 pr-6 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 outline-none cursor-pointer hover:border-primary/40">
                      {SISTEMAS.map(s => <option key={s}>{s}</option>)}
                    </select>
                    <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                  </div>
                  <div className="relative">
                    <select value={precoMax} onChange={e => setPrecoMax(e.target.value)}
                      className="appearance-none text-xs font-medium pl-2.5 pr-6 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 outline-none cursor-pointer hover:border-primary/40">
                      <option value="">Qualquer preço</option>
                      <option value="100000">Até R$ 100k</option>
                      <option value="200000">Até R$ 200k</option>
                      <option value="300000">Até R$ 300k</option>
                      <option value="500000">Até R$ 500k</option>
                    </select>
                    <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                  </div>
                  {temFiltros && (
                    <button onClick={clearAll} className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1 ml-auto">
                      <X className="w-3 h-3" /> Limpar tudo
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── CATEGORIAS ── */}
        <div className="bg-white border-b border-gray-100 stick-below-bar z-30">
          <div className="max-w-6xl mx-auto px-4 py-2 flex items-center gap-2 overflow-x-auto scrollbar-hide">
            {CATEGORIAS.map(cat => (
              <button key={cat.label} onClick={() => setCategoria(cat.label)}
                className={`flex items-center gap-1.5 text-xs font-semibold px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl whitespace-nowrap transition-all border shrink-0 ${
                  categoria === cat.label
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-white text-gray-600 border-gray-200 hover:border-primary/40 active:bg-gray-50"
                }`}>
                <span>{cat.icon}</span> {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 py-5">

          {/* ── SHOWCASE DESTAQUES ── */}
          {showShowcase && (
            <VeiculosEmDestaque veiculos={veiculos} onNavigate={id => navigate(`/classificados/${id}`)} />
          )}

          {/* ── CTA ANUNCIAR ── */}
          {!temFiltros && (
            <div className="bg-gradient-to-r from-primary to-green-600 rounded-2xl p-5 sm:p-6 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-extrabold text-primary-foreground fluid-base leading-tight title-clip-2">
                  Anuncie agora o seu Elétrico ou Híbrido
                </h3>
                <p className="text-primary-foreground/80 text-xs sm:text-sm mt-0.5">Alcance compradores especializados em veículos verdes</p>
              </div>
              <a href="https://volticar.com.br/login-register/" target="_blank" rel="noopener noreferrer"
                className="shrink-0 bg-white text-primary font-extrabold px-5 py-2.5 rounded-xl text-sm hover:bg-gray-50 transition-colors flex items-center gap-2 shadow-md whitespace-nowrap">
                Criar anúncio <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          )}

          {/* ── GRID TOOLBAR ── */}
          <div className="flex items-center justify-between mb-3 gap-2">
            <p className="text-sm text-gray-500">
              {loading
                ? <span className="inline-flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin text-primary" /> Buscando...</span>
                : <><span className="font-bold text-gray-900">{filtrados.length}</span> veículos</>
              }
            </p>
            <div className="flex items-center gap-2">
              {temFiltros && (
                <button onClick={clearAll} className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1">
                  <X className="w-3 h-3" /> Limpar
                </button>
              )}
              <div className="relative">
                <select value={sortBy} onChange={e => setSortBy(e.target.value)}
                  className="appearance-none text-xs border border-gray-200 text-gray-600 pl-2.5 pr-6 py-1.5 rounded-xl outline-none bg-white cursor-pointer hover:border-primary/40">
                  <option value="recent">Mais recentes</option>
                  <option value="price_asc">Menor preço</option>
                  <option value="price_desc">Maior preço</option>
                  <option value="km_asc">Menor km</option>
                </select>
                <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* ── PROMO CONSULTA DE PLACA — oculto temporariamente ── */}

          {/* ── GRID ── */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {Array.from({ length: PAGE_SIZE }).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl overflow-hidden border border-gray-100 animate-pulse">
                  <div className="aspect-[4/3] bg-gray-100" />
                  <div className="p-3 space-y-2">
                    <div className="h-4 bg-gray-100 rounded w-3/4" />
                    <div className="h-3 bg-gray-100 rounded w-1/2" />
                    <div className="h-4 bg-gray-100 rounded w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : visiveis.length === 0 ? (
            <div className="text-center py-16">
              <div className="text-5xl mb-4">🔍</div>
              <h3 className="font-bold text-gray-900 text-lg mb-2">Nenhum veículo encontrado</h3>
              <p className="text-gray-400 text-sm mb-4">Tente outros filtros</p>
              <button onClick={clearAll} className="text-primary font-semibold text-sm hover:underline">Limpar filtros</button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {visiveis.map(car => (
                  <VeiculoCard key={car.id} car={car} onClick={() => navigate(`/classificados/${car.id}`)} />
                ))}
              </div>
              {visibleCount < filtrados.length && (
                <div className="text-center mt-8">
                  <button onClick={() => setVisibleCount(n => n + PAGE_SIZE)}
                    className="bg-white border border-gray-200 text-gray-700 font-semibold px-8 py-3 rounded-2xl text-sm hover:border-primary/40 hover:text-primary transition-all active:scale-98">
                    Ver mais ({filtrados.length - visibleCount} restantes)
                  </button>
                </div>
              )}
            </>
          )}

          {/* ── NOSSOS PLANOS ── */}
          <section className="mt-16 mb-6">
            <div className="text-center mb-8">
              <p className="text-xs font-bold text-primary uppercase tracking-widest mb-2">Volt+Car | Planos para Anúncios</p>
              <h2 className="fluid-2xl font-extrabold text-gray-900 mb-2">Nossos planos</h2>
              <p className="text-gray-400 text-sm">Anuncie seu elétrico ou híbrido e alcance milhares de compradores</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5 max-w-4xl mx-auto">
              {/* Básico */}
              <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 flex flex-col hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-bold text-gray-500">Básico</p>
                  <span className="text-xs font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">🚗 1 veículo</span>
                </div>
                <div className="flex items-end gap-1 mb-1">
                  <span className="text-3xl font-extrabold text-gray-900">R$ 39,90</span>
                  <span className="text-gray-400 text-sm mb-1">/ plano</span>
                </div>
                <p className="text-xs text-gray-400 mb-4">Ideal para um veículo único</p>
                <ul className="space-y-2 mb-5 flex-1 text-sm text-gray-600">
                  {[
                    "1 veículo incluso",
                    "Duração: 1 ano",
                    "30 dias em destaque",
                    "Selo prioritário",
                  ].map(f => (
                    <li key={f} className="flex items-start gap-2"><span className="text-green-500 font-bold shrink-0 mt-0.5">✓</span>{f}</li>
                  ))}
                </ul>
                <a href="https://volticar.com.br/login-register/" target="_blank" rel="noopener noreferrer"
                  className="block text-center border-2 border-gray-200 text-gray-700 font-bold py-2.5 rounded-xl text-sm hover:border-primary hover:text-primary transition-all">
                  Anunciar agora
                </a>
              </div>

              {/* Intermediário — destaque */}
              <div className="bg-primary rounded-2xl p-5 sm:p-6 flex flex-col shadow-xl shadow-primary/20 relative">
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap">
                  <span className="bg-amber-400 text-amber-900 text-[10px] font-extrabold px-3 py-1 rounded-full shadow uppercase tracking-wide">🔥 Mais escolhido</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-bold text-primary-foreground/70">Intermediário</p>
                  <span className="text-xs font-bold bg-white/20 text-white px-2 py-0.5 rounded-full">🚗 5 veículos</span>
                </div>
                <div className="flex items-end gap-1 mb-1">
                  <span className="text-3xl font-extrabold text-primary-foreground">R$ 99,90</span>
                  <span className="text-primary-foreground/60 text-sm mb-1">/ plano</span>
                </div>
                <p className="text-xs text-primary-foreground/60 mb-4">Apenas R$ 19,98/veículo</p>
                <ul className="space-y-2 mb-5 flex-1 text-sm text-primary-foreground">
                  {[
                    "5 veículos inclusos",
                    "1 ano por anúncio",
                    "30 dias em destaque por veículo",
                    "Perfeito para revendedores",
                  ].map(f => (
                    <li key={f} className="flex items-start gap-2"><span className="font-bold shrink-0 mt-0.5">✓</span>{f}</li>
                  ))}
                </ul>
                <a href="https://volticar.com.br/login-register/" target="_blank" rel="noopener noreferrer"
                  className="block text-center bg-white text-primary font-extrabold py-2.5 rounded-xl text-sm hover:bg-gray-50 transition-colors shadow">
                  Escolher plano
                </a>
              </div>

              {/* Premium */}
              <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 flex flex-col hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-bold text-purple-600">Premium</p>
                  <span className="text-xs font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">🚗 10 veículos</span>
                </div>
                <div className="flex items-end gap-1 mb-1">
                  <span className="text-3xl font-extrabold text-gray-900">R$ 189,90</span>
                  <span className="text-gray-400 text-sm mb-1">/ plano</span>
                </div>
                <p className="text-xs text-gray-400 mb-4">Apenas R$ 18,99/veículo · máxima visibilidade</p>
                <ul className="space-y-2 mb-5 flex-1 text-sm text-gray-600">
                  {[
                    "10 veículos inclusos",
                    "1 ano para cada anúncio",
                    "30 dias em destaque individual",
                    "Máxima visibilidade",
                  ].map(f => (
                    <li key={f} className="flex items-start gap-2"><span className="text-green-500 font-bold shrink-0 mt-0.5">✓</span>{f}</li>
                  ))}
                </ul>
                <a href="https://volticar.com.br/login-register/" target="_blank" rel="noopener noreferrer"
                  className="block text-center bg-gradient-to-r from-purple-600 to-purple-700 text-white font-bold py-2.5 rounded-xl text-sm hover:opacity-90 transition-opacity">
                  Quero este plano
                </a>
              </div>
            </div>

            <div className="max-w-2xl mx-auto mt-6 bg-gray-50 border border-gray-100 rounded-2xl p-4 text-center">
              <p className="text-sm text-gray-500">
                <span className="font-semibold text-gray-700">✅ Benefícios comuns aos três planos:</span> fotos em alta resolução, relatório de visualizações, suporte prioritário.
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Após os <strong>30 dias em destaque</strong>, seu anúncio continua ativo por <strong>1 ano</strong>.
              </p>
            </div>
          </section>

        </div>
      </div>
      {/* ── DRAWER CONSULTA DE PLACA ── */}
      {placaPromoOpen && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => {
            setPlacaPromoOpen(false);
            setPlacaInput("");
            setPlacaConfirmada("");
          }} />
          <div className="relative w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-slate-950 shadow-2xl p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                  <FileSearch className="w-4 h-4 text-primary" />
                </div>
                <h2 className="font-extrabold text-white text-base">Consulta de Placa</h2>
              </div>
              <button onClick={() => { setPlacaPromoOpen(false); setPlacaInput(""); setPlacaConfirmada(""); }}
                className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step 1: input de placa */}
            {!placaConfirmada ? (
              <div className="space-y-4">
                <p className="text-slate-400 text-sm">Digite a placa do veículo que deseja consultar:</p>
                <div className="flex gap-2">
                  <input
                    value={placaInput}
                    onChange={e => setPlacaInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7))}
                    placeholder="Ex: ABC1D23"
                    maxLength={7}
                    className="flex-1 bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-xl px-4 py-3 text-lg font-bold tracking-widest uppercase outline-none focus:border-primary transition-colors"
                    onKeyDown={e => e.key === "Enter" && placaInput.length >= 7 && setPlacaConfirmada(placaInput)}
                  />
                  <button
                    onClick={() => setPlacaConfirmada(placaInput)}
                    disabled={placaInput.length < 7}
                    className="bg-primary text-primary-foreground font-bold px-5 py-3 rounded-xl text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity flex items-center gap-2"
                  >
                    <Search className="w-4 h-4" /> Buscar
                  </button>
                </div>
                <p className="text-xs text-slate-500">Placas antigas (ABC-1234) e Mercosul (ABC1D23) aceitas</p>
              </div>
            ) : (
              /* Step 2: planos de relatório */
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex-1 bg-slate-800 border border-primary/40 text-white rounded-xl px-4 py-2.5 text-lg font-bold tracking-widest text-center">
                    {placaConfirmada}
                  </div>
                  <button onClick={() => { setPlacaInput(""); setPlacaConfirmada(""); }}
                    className="text-xs text-slate-400 hover:text-primary transition-colors whitespace-nowrap">
                    Trocar placa
                  </button>
                </div>
                <VehicleReportCard key={placaConfirmada} plate={placaConfirmada} context="central" />
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
