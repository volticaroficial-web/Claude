import { useState, useEffect, useRef } from "react";
import { ScrollRow } from "@/components/market/scroll-row";
import { useLocation, useSearch } from "wouter";
import { Filter, Map as MapIcon, List, Search, MapPin, X, LocateFixed, Loader2, SlidersHorizontal, Zap, Sun, Wrench, Plus, Megaphone, Snowflake, Sparkles, Home } from "lucide-react";
import { Link } from "wouter";
import { useListWorkshops } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { WorkshopCard } from "@/components/workshop-card";
import { MapView } from "@/components/map-view";
import { MapErrorBoundary } from "@/components/map-error-boundary";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SERVICES } from "@/lib/services";
import { PROVIDER_TYPES, providerMeta } from "@/lib/provider-types";
import { useEmbedMode } from "@/hooks/use-embed-mode";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// Cidades mudam raramente — busca uma vez por sessão do app.
let citiesCache: string[] | null = null;

/** Build search params from filter values and navigate */
function buildQs(search: string, city: string, serviceType: string, verified: boolean, providerType: string) {
  const p = new URLSearchParams();
  if (search) p.append("search", search);
  if (city) p.append("city", city);
  if (serviceType && serviceType !== "all") p.append("serviceType", serviceType);
  if (verified) p.append("verified", "true");
  if (providerType) p.append("providerType", providerType);
  return p.toString();
}

export default function Market() {
  const [, setLocation] = useLocation();
  const locationSearch = useSearch(); // reactive — updates on every URL change
  
  const embed = useEmbedMode();
  const searchParams = new URLSearchParams(locationSearch);
  
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [city, setCity] = useState(searchParams.get("city") || "");
  const [serviceType, setServiceType] = useState(searchParams.get("serviceType") || "");
  const [verified, setVerified] = useState(searchParams.get("verified") === "true");
  const [providerType, setProviderType] = useState(searchParams.get("providerType") || "");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [mapSheetOpen, setMapSheetOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"map" | "list">(
    searchParams.get("viewMode") === "map" ? "map" : "list"
  );
  const [mapVisibilityVersion, setMapVisibilityVersion] = useState(0);

  // City autocomplete
  const [allCities, setAllCities] = useState<string[]>([]);
  const [citySuggestions, setCitySuggestions] = useState<string[]>([]);
  const [showCitySugg, setShowCitySugg] = useState(false);
  const cityRef = useRef<HTMLDivElement>(null);

  // Filter sheet city field (separate state to avoid conflicts)
  const [filterCity, setFilterCity] = useState(searchParams.get("city") || "");
  const [filterCitySugg, setFilterCitySugg] = useState<string[]>([]);
  const [showFilterCitySugg, setShowFilterCitySugg] = useState(false);
  const filterCityRef = useRef<HTMLDivElement>(null);

  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (citiesCache) { setAllCities(citiesCache); return; }
    fetch(`${BASE}/api/workshops/cities`)
      .then(r => r.json())
      .then((data: unknown) => {
        if (!Array.isArray(data)) return;
        const names = data
          .map((c: any) => (typeof c === "string" ? c : c?.city))
          .filter((c: any): c is string => typeof c === "string" && c.length > 0);
        citiesCache = Array.from(new Set(names));
        setAllCities(citiesCache);
      })
      .catch(() => {});
  }, []);

  function detectCity(onDetected: (c: string) => void) {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&format=json&accept-language=pt`,
            { headers: { "User-Agent": "VoltiCar/1.0" } }
          );
          const data = await r.json() as { address?: { city?: string; town?: string; municipality?: string } };
          const detected = data.address?.city || data.address?.town || data.address?.municipality || "";
          if (detected) onDetected(detected);
        } catch { /* silent */ } finally { setLocating(false); }
      },
      () => setLocating(false),
      { timeout: 8000 }
    );
  }

  // Autocomplete for top search bar city (1+ char)
  useEffect(() => {
    if (city.trim().length < 1) { setCitySuggestions([]); return; }
    const q = city.toLowerCase();
    setCitySuggestions(allCities.filter(c => c.toLowerCase().includes(q)).slice(0, 6));
  }, [city, allCities]);

  // Autocomplete for filter panel city (1+ char)
  useEffect(() => {
    if (filterCity.trim().length < 1) { setFilterCitySugg([]); return; }
    const q = filterCity.toLowerCase();
    setFilterCitySugg(allCities.filter(c => c.toLowerCase().includes(q)).slice(0, 6));
  }, [filterCity, allCities]);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (cityRef.current && !cityRef.current.contains(e.target as Node)) setShowCitySugg(false);
      if (filterCityRef.current && !filterCityRef.current.contains(e.target as Node)) setShowFilterCitySugg(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Sync local state when URL search params change (e.g., pill nav, back button)
  useEffect(() => {
    const sp = new URLSearchParams(locationSearch);
    setSearch(sp.get("search") || "");
    setCity(sp.get("city") || "");
    setFilterCity(sp.get("city") || "");
    setServiceType(sp.get("serviceType") || "");
    setVerified(sp.get("verified") === "true");
    setProviderType(sp.get("providerType") || "");
    setViewMode(sp.get("viewMode") === "map" ? "map" : "list");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationSearch]);

  const applyFilters = (overrides?: { search?: string; city?: string; serviceType?: string; verified?: boolean; providerType?: string }) => {
    const s = overrides?.search ?? search;
    const c = overrides?.city ?? filterCity;
    const st = overrides?.serviceType ?? serviceType;
    const v = overrides?.verified ?? verified;
    const pt = overrides?.providerType !== undefined ? overrides.providerType : providerType;
    const qs = buildQs(s, c, st, v, pt);
    setLocation(qs ? `/oficinas?${qs}` : "/oficinas");
  };

  const clearFilters = () => {
    setSearch(""); setCity(""); setFilterCity(""); setServiceType(""); setVerified(false); setProviderType("");
    setLocation("/oficinas");
  };

  // Primary query — driven by the URL
  const urlSearch = searchParams.get("search") || undefined;
  const urlCity   = searchParams.get("city")   || undefined;
  const urlSvc    = searchParams.get("serviceType") || undefined;
  const urlVerif  = searchParams.get("verified") === "true" ? true : undefined;
  const urlProviderType = searchParams.get("providerType") || undefined;

  const { data, isLoading } = useListWorkshops(
    {
      search: urlSearch,
      city:   urlCity,
      serviceType: urlSvc,
      verified: urlVerif,
      providerType: urlProviderType,
      limit: 200,
    },
    // A lista muda pouco: mantém em cache por 5 min e não refaz a busca ao
    // voltar para a aba — no iPhone isso eliminava um recarregamento inteiro.
    { query: { staleTime: 5 * 60_000, gcTime: 30 * 60_000, refetchOnWindowFocus: false, refetchOnMount: false, placeholderData: (prev: unknown) => prev } } as any,
  );

  // Fallback query: if primary returns 0 and city is set, retry with city only
  const hasPrimaryResults = (data?.total ?? 1) > 0;
  const needsFallback = !isLoading && !hasPrimaryResults && !!urlCity && (!!urlSearch || !!urlSvc);

  const { data: fallbackData, isLoading: isLoadingFallback } = useListWorkshops(
    { city: urlCity, verified: urlVerif, providerType: urlProviderType, limit: 200 },
    // Só dispara quando a busca principal não achou nada — antes essa consulta
    // extra saía em toda visita à página.
    { query: { enabled: needsFallback, staleTime: 5 * 60_000, refetchOnWindowFocus: false } } as any,
  );

  const loading = isLoading || (needsFallback && isLoadingFallback);
  const workshops = needsFallback
    ? (fallbackData?.workshops || [])
    : (data?.workshops || []);
  const total = needsFallback ? (fallbackData?.total ?? 0) : (data?.total ?? 0);

  // Vitrine por categoria (sem busca/filtro) + paginação incremental nos resultados
  const hasAnyFilter = Boolean(urlSearch || urlCity || urlSvc || urlVerif || urlProviderType);
  const showcaseMode = !hasAnyFilter;
  const pageStep = () => (typeof window !== "undefined" && window.innerWidth >= 768 ? 24 : 12);
  const [visibleCount, setVisibleCount] = useState(12);
  useEffect(() => { setVisibleCount(pageStep()); }, [locationSearch]);

  const SHOWCASE_ORDER: string[] = [
    "oficina",
    "instalador_carregador",
    "instalacao_solar",
    "instalador_ar_condicionado",
    "limpeza_solar",
    "eletrica_residencial",
    "desbloqueio_multimidia",
    "outro",
  ];
  const grouped = SHOWCASE_ORDER.map(pt => ({
    providerType: pt,
    meta: providerMeta(pt),
    items: workshops.filter(w => (w.providerType || "oficina") === pt),
  })).filter(g => g.items.length > 0);


  return (
    <Layout>
      <div className="flex flex-col">
        
        {/* Left Column: List & Filters */}
        <div className={`w-full flex-col bg-background z-10 transition-all ${viewMode === "map" ? "hidden" : "flex"}`}>
          
          {/* Header & Quick Filters */}
          <div className="p-4 border-b shrink-0 bg-background z-20 stick-below-bar">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-2xl font-bold">
                {!urlProviderType ? "Serviços de Carro Elétrico e Híbrido" :
                 urlProviderType === "oficina" ? "Oficina de Carro Elétrico" :
                 urlProviderType === "servicos" ? "Serviços EV" :
                 urlProviderType && urlProviderType !== "oficina"
                   ? providerMeta(urlProviderType).short
                   : "Oficina de Carro Elétrico"}
              </h1>
              
              {/* View Toggle (mobile + desktop) */}
              <div className="flex bg-muted rounded-lg p-1">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className={`h-8 px-3 ${viewMode === "list" ? "bg-background shadow-sm" : ""}`}
                  onClick={() => setViewMode("list")}
                >
                  <List className="h-4 w-4 mr-1.5" /> Lista
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className={`h-8 px-3 ${viewMode === "map" ? "bg-background shadow-sm" : ""}`}
                  onClick={() => { setViewMode("map"); setMapVisibilityVersion(v => v + 1); }}
                >
                  <MapIcon className="h-4 w-4 mr-1.5" /> Mapa
                </Button>
              </div>
            </div>

            {/* Category pills — Level 1 */}
            <div className="flex gap-2 mb-3 overflow-x-auto pb-1 scrollbar-hide">
              {[
                { label: "Todos", value: "", icon: null },
                { label: "Oficinas", value: "oficina", icon: <Wrench className="h-3.5 w-3.5" /> },
                { label: "Serviços", value: "servicos", icon: <Zap className="h-3.5 w-3.5" /> },
              ].map(({ label, value, icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    const sp = new URLSearchParams(window.location.search);
                    if (value === "") sp.delete("providerType");
                    else sp.set("providerType", value);
                    setLocation(`/oficinas${sp.toString() ? "?" + sp.toString() : ""}`);
                  }}
                  className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all border ${
                    urlProviderType === value || (value === "" && !urlProviderType)
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
                  }`}
                >
                  {icon}
                  {label}
                </button>
              ))}
            </div>

            {/* Sub-pills — Level 2 (only visible when Serviços selected) */}
            {(urlProviderType === "servicos" || (urlProviderType && urlProviderType !== "oficina")) && (
              <div className="flex gap-2 mb-3 overflow-x-auto pb-1 scrollbar-hide">
                {[
                  { label: "Todos Serviços", value: "servicos", icon: <Zap className="h-3.5 w-3.5" /> },
                  { label: "Carregadores", value: "instalador_carregador", icon: <Zap className="h-3.5 w-3.5 text-yellow-500" /> },
                  { label: "Energia Solar", value: "instalacao_solar", icon: <Sun className="h-3.5 w-3.5 text-orange-500" /> },
                  { label: "Ar Condicionado", value: "instalador_ar_condicionado", icon: <Snowflake className="h-3.5 w-3.5 text-sky-500" /> },
                  { label: "Limpeza Solar", value: "limpeza_solar", icon: <Sparkles className="h-3.5 w-3.5 text-amber-500" /> },
                  { label: "Elétrica Residencial", value: "eletrica_residencial", icon: <Home className="h-3.5 w-3.5 text-purple-500" /> },
                  { label: "Desbloqueio de Multimídia", value: "desbloqueio_multimidia", icon: <span className="text-[13px]">📺</span> },
                ].map(({ label, value, icon }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      const sp = new URLSearchParams(window.location.search);
                      sp.set("providerType", value);
                      setLocation(`/oficinas?${sp.toString()}`);
                    }}
                    className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all border ${
                      urlProviderType === value
                        ? "bg-primary/15 text-primary border-primary/40 shadow-sm"
                        : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
                    }`}
                  >
                    {icon}
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              {/* Top search bar — also has city autocomplete inline */}
              <div className="relative flex-1" ref={cityRef}>
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Cidade (ex: São Paulo)..." 
                  className="pl-9 pr-9 bg-muted/50 border-transparent focus-visible:ring-1"
                  value={city}
                  onChange={(e) => { setCity(e.target.value); setShowCitySugg(true); }}
                  onFocus={() => setShowCitySugg(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setShowCitySugg(false);
                      applyFilters({ city });
                    }
                  }}
                  autoComplete="off"
                />
                {city && (
                  <button
                    type="button"
                    aria-label="Limpar campo de cidade"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                    onClick={() => { setCity(""); applyFilters({ city: "" }); }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                {showCitySugg && citySuggestions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-card border rounded-lg shadow-lg z-50 overflow-hidden">
                    {citySuggestions.map(c => (
                      <button
                        key={c}
                        type="button"
                        className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center gap-2"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setCity(c);
                          setShowCitySugg(false);
                          applyFilters({ city: c });
                        }}
                      >
                        <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              
              <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Filtrar resultados" className="shrink-0 border-border bg-card">
                    <Filter className="h-4 w-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent className="w-[300px] sm:w-[400px] overflow-y-auto">
                  <div className="flex flex-col gap-6 py-4">
                    <div className="flex justify-between items-center">
                      <h2 className="text-xl font-bold">Filtros</h2>
                      <Button variant="ghost" size="sm" onClick={clearFilters}>Limpar</Button>
                    </div>
                    
                    <div className="space-y-4">
                      {/* Tipo de Prestador */}
                      <div className="space-y-2">
                        <Label>Tipo de prestador</Label>
                        <Select value={providerType || "all"} onValueChange={v => setProviderType(v === "all" ? "" : v)}>
                          <SelectTrigger>
                            <SelectValue placeholder="Todos os tipos" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Todos</SelectItem>
                            <SelectItem value="oficina">🔧 Oficinas</SelectItem>
                            <SelectItem value="instalador_carregador">⚡ Instalador de Carregador</SelectItem>
                            <SelectItem value="instalacao_solar">☀️ Instalação Solar</SelectItem>
                            <SelectItem value="instalador_ar_condicionado">❄️ Ar Condicionado</SelectItem>
                            <SelectItem value="limpeza_solar">🧽 Limpeza de Placa Solar</SelectItem>
                            <SelectItem value="eletrica_residencial">🏠 Elétrica Residencial</SelectItem>
                          <SelectItem value="desbloqueio_multimidia">📺 Desbloqueio de Multimídia</SelectItem>
                            <SelectItem value="desbloqueio_multimidia">📺 Desbloqueio de Multimídia</SelectItem>
                            <SelectItem value="outro">🛠️ Outros Serviços</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Filter panel city with autocomplete */}
                      <div className="space-y-2">
                        <Label>Cidade</Label>
                        <div className="relative" ref={filterCityRef}>
                          <div className="relative flex items-center">
                            <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                            <Input
                              placeholder="Ex: São Paulo"
                              value={filterCity}
                              onChange={(e) => { setFilterCity(e.target.value); setShowFilterCitySugg(true); }}
                              onFocus={() => setShowFilterCitySugg(true)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  setShowFilterCitySugg(false);
                                  applyFilters({ city: filterCity });
                                }
                              }}
                              autoComplete="off"
                              className="pl-9 pr-9"
                            />
                            <button
                              type="button"
                              aria-label="Usar minha localização"
                              title="Usar minha localização"
                              onClick={() => detectCity((c) => { setFilterCity(c); })}
                              className="absolute right-2 p-1 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                            >
                              {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
                            </button>
                          </div>
                          {showFilterCitySugg && filterCitySugg.length > 0 && (
                            <div className="absolute top-full left-0 right-0 mt-1 bg-card border rounded-lg shadow-lg z-50 overflow-hidden">
                              {filterCitySugg.map(c => (
                                <button
                                  key={c}
                                  type="button"
                                  className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center gap-2"
                                  onMouseDown={(e) => { e.preventDefault(); setFilterCity(c); setShowFilterCitySugg(false); }}
                                >
                                  <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                  {c}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Name search */}
                      <div className="space-y-2">
                        <Label>Buscar por nome</Label>
                        <div className="relative">
                          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Nome da oficina..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                            className="pl-9"
                          />
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <Label>Especialidade</Label>
                        <Select value={serviceType || "all"} onValueChange={(v) => setServiceType(v === "all" ? "" : v)}>
                          <SelectTrigger>
                            <SelectValue placeholder="Todas as especialidades" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Todas</SelectItem>
                            {SERVICES.map(svc => (
                              <SelectItem key={svc.slug} value={svc.slug}>{svc.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="flex items-center space-x-2 pt-2">
                        <Checkbox 
                          id="verified" 
                          checked={verified} 
                          onCheckedChange={(c) => setVerified(c as boolean)} 
                        />
                        <Label htmlFor="verified" className="cursor-pointer">Apenas oficinas verificadas</Label>
                      </div>
                    </div>
                    
                    <Button className="w-full mt-4" onClick={() => { applyFilters(); setSheetOpen(false); }}>
                      Aplicar Filtros
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
            
            {/* Active Filters Display */}
            {(searchParams.get("city") || searchParams.get("serviceType") || searchParams.get("search") || searchParams.get("verified") === "true") && (
              <div className="flex flex-wrap gap-2 mt-3 pt-1">
                {searchParams.get("city") && (
                  <Button variant="secondary" size="sm" className="h-6 text-xs"
                    onClick={() => { setCity(""); setFilterCity(""); applyFilters({ city: "" }); }}>
                    <MapPin className="h-3 w-3 mr-1" />{searchParams.get("city")} <X className="h-3 w-3 ml-1" />
                  </Button>
                )}
                {searchParams.get("serviceType") && (
                  <Button variant="secondary" size="sm" className="h-6 text-xs"
                    onClick={() => { setServiceType(""); applyFilters({ serviceType: "" }); }}>
                    {SERVICES.find(s => s.slug === searchParams.get("serviceType"))?.label ?? searchParams.get("serviceType")} <X className="h-3 w-3 ml-1" />
                  </Button>
                )}
                {searchParams.get("search") && (
                  <Button variant="secondary" size="sm" className="h-6 text-xs"
                    onClick={() => { setSearch(""); applyFilters({ search: "" }); }}>
                    "{searchParams.get("search")}" <X className="h-3 w-3 ml-1" />
                  </Button>
                )}
                {searchParams.get("verified") === "true" && (
                  <Button variant="secondary" size="sm" className="h-6 text-xs bg-primary/20 text-primary hover:bg-primary/30"
                    onClick={() => { setVerified(false); applyFilters({ verified: false }); }}>
                    Verificadas <X className="h-3 w-3 ml-1" />
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* List Area */}
          <div className="p-4 bg-muted/20 mx-auto w-full max-w-7xl">
            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-32 w-full rounded-xl" />
                ))}
              </div>
            ) : workshops.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-center text-muted-foreground">
                <MapPin className="h-10 w-10 mb-2 opacity-20" />
                <p>Nenhuma oficina encontrada com estes filtros.</p>
                <Button variant="link" onClick={clearFilters}>Limpar filtros</Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4 pb-20 md:pb-8">
                {needsFallback && (
                  <div className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Sem resultados exatos — mostrando todas as oficinas em <strong>{urlCity}</strong>.
                  </div>
                )}

                {/* CTA gradiente — mesmo padrão visual da página /classificados */}
                <Link
                  href="/cadastrar-oficina"
                  className="block bg-gradient-to-r from-primary to-green-600 rounded-2xl p-5 sm:p-6 hover:opacity-95 transition-opacity"
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-extrabold text-primary-foreground text-base sm:text-lg leading-tight">
                        Anuncie sua oficina ou serviço na VoltiCar
                      </h3>
                      <p className="text-primary-foreground/85 text-xs sm:text-sm mt-0.5">
                        Apareça para milhares de donos de elétricos e híbridos. Plano único de R$ 39,00.
                      </p>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-2 bg-card text-primary font-extrabold px-5 py-2.5 rounded-xl text-sm shadow-md whitespace-nowrap">
                      <Plus className="h-4 w-4" /> Cadastrar agora
                    </span>
                  </div>
                </Link>

                {showcaseMode ? (
                  <>
                    {grouped.map(g => (
                      <section key={g.providerType} className="mb-2">
                        <div className="flex items-end justify-between mb-2">
                          <h2 className="text-base font-bold flex items-center gap-2">
                            <span>{g.meta.emoji}</span> {g.meta.label}
                            <span className="text-xs font-normal text-muted-foreground">({g.items.length})</span>
                          </h2>
                          <button
                            type="button"
                            className="text-xs font-semibold text-primary hover:underline"
                            onClick={() => setLocation(`/oficinas?providerType=${g.providerType}`)}
                          >
                            Ver todos
                          </button>
                        </div>
                        <ScrollRow className="gap-3 md:gap-4 pb-2">
                          {g.items.slice(0, 16).map(w => (
                            <WorkshopCard key={w.id} workshop={w} layout="carousel" />
                          ))}
                          <Link
                            href="/cadastrar-oficina"
                            className="w-[200px] md:w-[240px] shrink-0 snap-start rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 transition-colors p-4 flex flex-col items-center justify-center text-center gap-2"
                          >
                            <Megaphone className="h-6 w-6 text-primary" />
                            <span className="font-semibold text-sm">Anuncie aqui</span>
                            <span className="text-xs text-muted-foreground">Seu serviço nesta vitrine</span>
                          </Link>
                        </ScrollRow>
                      </section>
                    ))}
                  </>
                ) : (
                  <>
                    <div className="text-sm text-muted-foreground mb-1">
                      {Math.min(visibleCount, workshops.length)} de {total}{" "}
                      {urlProviderType && urlProviderType !== "oficina" && urlProviderType !== "servicos"
                        ? providerMeta(urlProviderType).label.toLowerCase() + "es" :
                       urlProviderType === "oficina" ? "oficinas" :
                       urlProviderType === "servicos" ? "prestadores de serviços" :
                       "prestadores"}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {workshops.slice(0, visibleCount).map(w => (
                        <WorkshopCard key={w.id} workshop={w} layout="grid" />
                      ))}
                    </div>
                    {workshops.length > visibleCount && (
                      <Button
                        variant="outline"
                        className="w-full sm:w-auto sm:mx-auto sm:px-10"
                        onClick={() =>
                          setVisibleCount(c =>
                            c + (typeof window !== "undefined" && window.innerWidth >= 768 ? 24 : 12),
                          )
                        }
                      >
                        Ver mais ({workshops.length - visibleCount} restantes)
                      </Button>
                    )}
                  </>
                )}
                {/* Card para anunciar (último item da lista) */}
                <Link href="/cadastrar-oficina" className="block rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 transition-colors p-5">
                  <div className="flex items-start gap-4">
                    <div className="h-12 w-12 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                      <Megaphone className="h-6 w-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-base mb-1">Anuncie sua oficina ou serviço</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        Apareça para milhares de donos de elétricos e híbridos do Brasil.
                        Plano único <strong className="text-foreground">R$ 39,00</strong> (oficina/serviço, pagamento único).
                      </p>
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                        <Plus className="h-4 w-4" /> Cadastrar agora
                      </span>
                    </div>
                  </div>
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Map */}
        <div className={`relative bg-muted z-0 w-full ${viewMode === "list" ? "hidden" : "block h-[calc(100svh-64px)]"}`}>
          <MapErrorBoundary>
            <MapView
              workshops={workshops}
              className="h-full w-full rounded-none"
              visibilityVersion={mapVisibilityVersion}
            />
          </MapErrorBoundary>

          {/* Floating actions on map */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[1000] flex gap-3">
            <Button
              className="rounded-full shadow-lg gap-2 font-medium px-5 bg-card text-foreground hover:bg-muted border border-border"
              onClick={() => setViewMode("list")}
            >
              <List className="h-4 w-4" /> Ver lista
            </Button>
            {/* Filter sheet accessible from map view */}
            <Sheet open={mapSheetOpen} onOpenChange={setMapSheetOpen}>
              <SheetTrigger asChild>
                <Button className="rounded-full shadow-lg gap-2 font-medium px-5 bg-card text-foreground hover:bg-muted border border-border">
                  <SlidersHorizontal className="h-4 w-4" /> Filtros
                  {(urlCity || urlSvc || urlSearch || urlVerif || urlProviderType) && (
                    <span className="bg-primary text-primary-foreground rounded-full w-4 h-4 text-[10px] flex items-center justify-center ml-0.5">
                      {[urlCity, urlSvc, urlSearch, urlVerif, urlProviderType].filter(Boolean).length}
                    </span>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent className="w-[300px] sm:w-[400px] overflow-y-auto">
                <div className="flex flex-col gap-6 py-4">
                  <div className="flex justify-between items-center">
                    <h2 className="text-xl font-bold">Filtros</h2>
                    <Button variant="ghost" size="sm" onClick={clearFilters}>Limpar</Button>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Tipo de prestador</Label>
                      <Select value={providerType || "all"} onValueChange={v => setProviderType(v === "all" ? "" : v)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Todos os tipos" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Todos</SelectItem>
                          <SelectItem value="oficina">🔧 Oficinas</SelectItem>
                          <SelectItem value="instalador_carregador">⚡ Carregadores</SelectItem>
                          <SelectItem value="instalacao_solar">☀️ Energia Solar</SelectItem>
                          <SelectItem value="instalador_ar_condicionado">❄️ Ar Condicionado</SelectItem>
                          <SelectItem value="limpeza_solar">🧽 Limpeza Solar</SelectItem>
                          <SelectItem value="eletrica_residencial">🏠 Elétrica Residencial</SelectItem>
                          <SelectItem value="outro">🛠️ Outros Serviços</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Cidade</Label>
                      <div className="relative" ref={filterCityRef}>
                        <div className="relative flex items-center">
                          <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                          <Input
                            placeholder="Ex: São Paulo"
                            value={filterCity}
                            onChange={(e) => { setFilterCity(e.target.value); setShowFilterCitySugg(true); }}
                            onFocus={() => setShowFilterCitySugg(true)}
                            onKeyDown={(e) => { if (e.key === 'Enter') { setShowFilterCitySugg(false); applyFilters({ city: filterCity }); }}}
                            autoComplete="off"
                            className="pl-9 pr-9"
                          />
                          <button type="button" onClick={() => detectCity((c) => setFilterCity(c))}
                            className="absolute right-2 p-1 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors">
                            {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
                          </button>
                        </div>
                        {showFilterCitySugg && filterCitySugg.length > 0 && (
                          <div className="absolute top-full left-0 right-0 mt-1 bg-card border rounded-lg shadow-lg z-50 overflow-hidden">
                            {filterCitySugg.map(c => (
                              <button key={c} type="button"
                                className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center gap-2"
                                onMouseDown={(e) => { e.preventDefault(); setFilterCity(c); setShowFilterCitySugg(false); }}>
                                <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />{c}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Especialidade</Label>
                      <Select value={serviceType || "all"} onValueChange={(v) => setServiceType(v === "all" ? "" : v)}>
                        <SelectTrigger><SelectValue placeholder="Todas as especialidades" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Todas</SelectItem>
                          {SERVICES.map(svc => <SelectItem key={svc.slug} value={svc.slug}>{svc.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center space-x-2 pt-2">
                      <Checkbox id="verified-map" checked={verified} onCheckedChange={(c) => setVerified(c as boolean)} />
                      <Label htmlFor="verified-map" className="cursor-pointer">Apenas verificadas</Label>
                    </div>
                  </div>
                  <Button className="w-full mt-4" onClick={() => { applyFilters(); setMapSheetOpen(false); }}>Aplicar Filtros</Button>
                </div>
              </SheetContent>
            </Sheet>

            <Button 
              className="rounded-full shadow-lg gap-2 font-medium px-5"
              onClick={() => setViewMode("list")}
            >
              <List className="h-4 w-4" /> Lista
            </Button>
          </div>
        </div>
        
      </div>

      {/* FAB: Cadastrar oficina/serviço */}
      <Link
        href="/cadastrar-oficina"
        title="Cadastrar oficina ou serviço"
        className="vc-fab h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-xl shadow-primary/30 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
      >
        <Plus className="h-7 w-7" />
      </Link>
    </Layout>
  );
}
