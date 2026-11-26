import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  Zap, MapPin, Search, BatteryCharging, Wrench, Tag, ShoppingBag,
  Car, ChevronRight, Navigation, Sun,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useListFeaturedWorkshops } from "@workspace/api-client-react";
import { getVehiclePhoto } from "@/lib/vehicle-photos";
import { MapErrorBoundary } from "@/components/map-error-boundary";
import { StationsMiniMap } from "@/components/stations-mini-map";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");


function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}


type Station = { id: number; name: string; lat: number; lng: number; city: string; state: string; powerKw: number };
type Veiculo = { id: string | number; nome?: string; titulo?: string; marca?: string; modelo?: string; ano?: string | number; preco?: number | string; cidade?: string; estado?: string; imagem?: string; thumbnail?: string; galeria?: string[]; slug?: string };

type Tab = "estacoes" | "classificados" | "oficinas";

export function SplitHero({
  city, state, totalStations, totalWorkshops,
}: {
  city?: string | null;
  state?: string | null;
  totalStations?: number;
  totalWorkshops?: number;
}) {
  const [, navigate] = useLocation();
  const [tab, setTab] = useState<Tab>("estacoes");
  const [query, setQuery] = useState("");
  const [stations, setStations] = useState<Station[]>([]);
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const { data: workshops = [] } = useListFeaturedWorkshops({ limit: 12 });

  /* Get user position (best-effort) */
  useEffect(() => {
    if (typeof window === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => setUserPos([p.coords.latitude, p.coords.longitude]),
      () => {},
      { timeout: 6000, maximumAge: 86400000 },
    );
  }, []);

  /* Load stations */
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("charging_stations")
        .select("id,name,lat,lng,city,state,power_kw")
        .eq("is_public", true)
        .limit(800);
      setStations((data || []).map((r: any) => ({
        id: r.id, name: r.name, lat: r.lat, lng: r.lng,
        city: r.city, state: r.state, powerKw: r.power_kw,
      })));
    })();
  }, []);

  /* Load classificados (city-aware) */
  useEffect(() => {
    const p = new URLSearchParams({ per_page: "12" });
    if (city) p.set("cidade", city);
    fetch(`${BASE}/api/classificados?${p}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list: Veiculo[] = d?.results || [];
        if (list.length) return setVeiculos(list);
        // fallback: nationwide
        fetch(`${BASE}/api/classificados?per_page=12`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d2) => setVeiculos(d2?.results || []));
      })
      .catch(() => {});
  }, [city]);

  /* Sort stations by distance */
  const sortedStations = useMemo(() => {
    if (!userPos) return stations;
    const [lat, lng] = userPos;
    return [...stations].sort((a, b) => haversine(lat, lng, a.lat, a.lng) - haversine(lat, lng, b.lat, b.lng));
  }, [stations, userPos]);

  const center: [number, number] = userPos
    ?? (stations[0] ? [stations[0].lat, stations[0].lng] : [-14.235, -51.925]); // Brasil
  const zoom = userPos ? 12 : 4;

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/mapa-recarga?busca=${encodeURIComponent(q)}` : "/mapa-recarga");
  };

  const fmtPreco = (v: Veiculo["preco"]) => {
    const n = typeof v === "string" ? Number(v.replace(/\D/g, "")) : Number(v || 0);
    if (!n) return "Sob consulta";
    return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <section className="relative bg-gradient-to-b from-[#05080f] via-[#0a1320] to-background">
      {/* Brand bar */}
      <div className="container mx-auto px-4 pt-5 pb-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 shrink-0 rounded-2xl bg-white/5 backdrop-blur-xl border border-white/10 flex items-center justify-center">
              <Zap className="h-5 w-5 text-primary" fill="currentColor" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl md:text-3xl font-semibold tracking-tight leading-none">VoltiCar</h1>
              <p className="text-[11px] md:text-xs text-white/55 flex items-center gap-1.5 mt-1.5 font-medium">
                <Sun className="h-3 w-3 text-yellow-300" /> {greeting()}
                {city && <><span className="text-white/20">·</span><MapPin className="h-3 w-3" /> {city}</>}
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-1 text-xs text-white/75 bg-white/5 backdrop-blur-xl border border-white/10 rounded-full px-3 py-1.5 shrink-0">
            <span className="flex items-center gap-1 px-2"><BatteryCharging className="h-3.5 w-3.5 text-emerald-400" /> {totalStations ?? 0}</span>
            <span className="h-3 w-px bg-white/15" />
            <span className="flex items-center gap-1 px-2"><Wrench className="h-3.5 w-3.5 text-primary" /> {totalWorkshops ?? 0}</span>
          </div>
        </div>
      </div>

      {/* Split layout */}
      <div className="container mx-auto px-4 pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-4 rounded-3xl overflow-hidden border border-white/10 bg-card shadow-[0_20px_60px_-30px_rgba(0,0,0,0.5)]">

          {/* LEFT — Map */}
          <div className="relative h-[340px] lg:h-[560px] bg-muted">
            <MapErrorBoundary>
              <StationsMiniMap
                stations={stations}
                userPos={userPos}
                center={center}
                zoom={zoom}
              />
            </MapErrorBoundary>


            {/* Floating search */}
            <form onSubmit={submitSearch} className="absolute top-4 inset-x-4 z-[400] flex gap-2">
              <div className="flex-1 bg-white/95 backdrop-blur-md rounded-2xl h-12 flex items-center px-4 border border-white shadow-lg">
                <Search className="h-5 w-5 text-emerald-600 shrink-0" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Onde você quer carregar?"
                  className="ml-3 bg-transparent outline-none text-sm font-medium text-slate-700 placeholder:text-slate-400 w-full min-w-0"
                />
              </div>
              <button
                type="button"
                onClick={() => navigator.geolocation?.getCurrentPosition((p) => setUserPos([p.coords.latitude, p.coords.longitude]))}
                aria-label="Usar minha localização"
                className="h-12 w-12 shrink-0 bg-white shadow-lg rounded-2xl flex items-center justify-center border border-white text-slate-700 hover:bg-slate-50"
              >
                <Navigation className="h-5 w-5" />
              </button>
            </form>

            {/* Bottom metrics chip */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[400]">
              <div className="bg-white/95 backdrop-blur-md px-5 py-2.5 rounded-2xl shadow-xl flex items-center gap-5 border border-white">
                <div className="text-center">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Eletropostos</p>
                  <p className="text-base font-bold text-slate-800">{(totalStations ?? stations.length).toLocaleString("pt-BR")}</p>
                </div>
                <div className="h-7 w-px bg-slate-200" />
                <Link href="/mapa-recarga">
                  <span className="text-xs font-bold text-emerald-600 cursor-pointer flex items-center gap-1">
                    Abrir mapa <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              </div>
            </div>
          </div>

          {/* RIGHT — Feed */}
          <div className="flex flex-col bg-card min-h-[420px] lg:min-h-0">
            {/* Tabs */}
            <div className="px-5 pt-5 pb-3 border-b border-border">
              <div className="flex gap-1 overflow-x-auto scrollbar-hide -mx-1 px-1">
                {([
                  { id: "estacoes", label: "Estações", Icon: Zap },
                  { id: "classificados", label: "Classificados", Icon: Tag },
                  { id: "oficinas", label: "Oficinas", Icon: Wrench },
                ] as { id: Tab; label: string; Icon: any }[]).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`shrink-0 px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-1.5 ${
                      tab === id
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Feed body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 max-h-[420px] lg:max-h-[470px]">
              {tab === "estacoes" && (
                <>
                  {sortedStations.slice(0, 6).map((s) => (
                    <Link key={s.id} href="/mapa-recarga">
                      <div className="flex gap-3 items-center p-2 -mx-2 rounded-2xl hover:bg-muted cursor-pointer">
                        <div className="h-12 w-12 shrink-0 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
                          <BatteryCharging className="h-6 w-6" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" /><span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" /></span>
                            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Disponível</span>
                          </div>
                          <h3 className="font-bold text-sm truncate">{s.name}</h3>
                          <p className="text-xs text-muted-foreground truncate">{s.city}, {s.state}{userPos ? ` · ${haversine(userPos[0], userPos[1], s.lat, s.lng).toFixed(1)} km` : ""}</p>
                        </div>
                        <span className="shrink-0 text-xs font-bold text-foreground px-2 py-1 bg-muted rounded-lg">{s.powerKw}kW</span>
                      </div>
                    </Link>
                  ))}
                  {sortedStations.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-8">Carregando estações…</p>
                  )}
                </>
              )}

              {tab === "classificados" && (
                <>
                  {veiculos.slice(0, 6).map((v) => {
                    const title = v.nome || v.titulo || `${v.marca || ""} ${v.modelo || ""}`.trim() || "Veículo elétrico";
                    const href = `/classificados/${v.slug || v.id}`;
                    const img = v.thumbnail || v.imagem || (v.galeria && v.galeria[0]) || getVehiclePhoto(v.marca, v.modelo);
                    return (
                      <Link key={v.id} href={href}>
                        <div className="flex gap-3 p-2 -mx-2 rounded-2xl hover:bg-muted cursor-pointer">
                          <div className="h-20 w-24 shrink-0 rounded-xl bg-muted overflow-hidden flex items-center justify-center">
                            {img ? <img src={img} alt={title} className="w-full h-full object-contain p-1" loading="lazy" /> : <Car className="h-8 w-8 text-muted-foreground" />}
                          </div>
                          <div className="min-w-0 flex-1 flex flex-col justify-center">
                            <h3 className="font-bold text-sm line-clamp-2">{title}</h3>
                            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
                              <MapPin className="h-3 w-3 shrink-0" /> {v.cidade || "—"}{v.estado ? `, ${v.estado}` : ""}
                            </p>
                            <p className="mt-1 font-extrabold text-primary text-sm">{fmtPreco(v.preco)}</p>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                  {veiculos.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-8">Nenhum veículo encontrado.</p>
                  )}
                </>
              )}

              {tab === "oficinas" && (
                <>
                  {(workshops as any[]).slice(0, 6).map((w) => (
                    <Link key={w.id} href={`/oficina/${w.slug}`}>
                      <div className="flex gap-3 items-center p-2 -mx-2 rounded-2xl hover:bg-muted cursor-pointer">
                        <div className="h-12 w-12 shrink-0 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                          <Wrench className="h-6 w-6" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold text-sm truncate">{w.name}</h3>
                          <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                            <MapPin className="h-3 w-3 shrink-0" /> {w.city}, {w.state}
                          </p>
                        </div>
                        <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                      </div>
                    </Link>
                  ))}
                  {workshops.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-8">Carregando oficinas…</p>
                  )}
                </>
              )}
            </div>

            {/* Footer quick actions */}
            <div className="px-5 py-4 border-t border-border bg-card">
              <div className="grid grid-cols-4 gap-2">
                {[
                  { href: "/garagem", label: "Garagem", Icon: BatteryCharging, color: "text-sky-500" },
                  { href: "/classificados", label: "Comprar", Icon: Tag, color: "text-amber-500" },
                  { href: "/loja", label: "Loja", Icon: ShoppingBag, color: "text-violet-500" },
                  { href: "/meu-painel", label: "Painel", Icon: Car, color: "text-emerald-500" },
                ].map(({ href, label, Icon, color }) => (
                  <Link key={label} href={href}>
                    <div className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-muted cursor-pointer">
                      <Icon className={`h-5 w-5 ${color}`} />
                      <span className="text-[11px] font-semibold">{label}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
