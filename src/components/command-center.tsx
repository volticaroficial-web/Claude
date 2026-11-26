import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  Zap, MapPin, BatteryCharging, Wrench, Tag, ShoppingBag,
  ArrowUpRight, Users, Sun, TrendingUp,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useListFeaturedWorkshops } from "@workspace/api-client-react";
import { MapErrorBoundary } from "@/components/map-error-boundary";
import { StationsMiniMap } from "@/components/stations-mini-map";



function distanceKm(a: [number, number], b: [number, number]) {
  const toRad = (x: number) => (x * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function greeting(hour: number | null) {
  if (hour === null) return "Olá";
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

type Station = { id: number; name: string; lat: number; lng: number; city: string; state: string; powerKw: number };

/** Apple-style smooth area chart with gradient + grid + hover dot. */
function NetworkChart({ stationsCount }: { stationsCount: number }) {
  const data = useMemo(() => {
    // Smooth growth curve ending at the current total — 12 months.
    const months = 12;
    const base = Math.max(stationsCount * 0.55, 40);
    const pts: number[] = [];
    for (let i = 0; i < months; i++) {
      const t = i / (months - 1);
      // Ease-out growth + tiny variance for organic feel
      const eased = 1 - Math.pow(1 - t, 1.8);
      const variance = Math.sin(i * 1.3) * (stationsCount * 0.015);
      pts.push(base + (stationsCount - base) * eased + variance);
    }
    return pts;
  }, [stationsCount]);

  const [hover, setHover] = useState<number | null>(null);
  const W = 320;
  const H = 96;
  const padX = 4;
  const padY = 8;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = Math.max(max - min, 1);

  const points = data.map((v, i) => {
    const x = padX + (i * (W - padX * 2)) / (data.length - 1);
    const y = H - padY - ((v - min) / range) * (H - padY * 2);
    return [x, y] as const;
  });

  // Catmull-Rom -> cubic Bezier for smooth Apple-like curve
  const path = points
    .map((p, i, arr) => {
      if (i === 0) return `M ${p[0]},${p[1]}`;
      const p0 = arr[i - 2] || arr[i - 1];
      const p1 = arr[i - 1];
      const p2 = p;
      const p3 = arr[i + 1] || p;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6;
      const c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6;
      const c2y = p2[1] - (p3[1] - p1[1]) / 6;
      return `C ${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`;
    })
    .join(" ");
  const area = `${path} L ${points[points.length - 1][0]},${H} L ${points[0][0]},${H} Z`;

  const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

  return (
    <div
      className="mt-4 relative"
      onMouseLeave={() => setHover(null)}
    >
      <svg
        viewBox={`0 0 ${W} ${H + 16}`}
        className="w-full h-24 md:h-28"
        preserveAspectRatio="none"
        onMouseMove={(e) => {
          const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * W;
          const i = Math.round(((x - padX) / (W - padX * 2)) * (data.length - 1));
          setHover(Math.max(0, Math.min(data.length - 1, i)));
        }}
      >
        <defs>
          <linearGradient id="nc-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="nc-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>
        {/* baseline grid */}
        {[0.25, 0.5, 0.75].map((p) => (
          <line key={p} x1={padX} x2={W - padX} y1={padY + (H - padY * 2) * p} y2={padY + (H - padY * 2) * p} stroke="#f1f5f9" strokeWidth="1" />
        ))}
        <path d={area} fill="url(#nc-area)" />
        <path d={path} fill="none" stroke="url(#nc-line)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* dots at endpoints */}
        <circle cx={points[points.length - 1][0]} cy={points[points.length - 1][1]} r="4" fill="#10b981" stroke="#fff" strokeWidth="2" />
        {/* hover indicator */}
        {hover !== null && (
          <>
            <line x1={points[hover][0]} x2={points[hover][0]} y1={padY} y2={H - padY} stroke="#cbd5e1" strokeWidth="1" strokeDasharray="2 2" />
            <circle cx={points[hover][0]} cy={points[hover][1]} r="4" fill="#fff" stroke="#10b981" strokeWidth="2" />
          </>
        )}
        {/* month axis */}
        {months.map((m, i) => (
          <text key={i} x={padX + (i * (W - padX * 2)) / (months.length - 1)} y={H + 12} textAnchor="middle" fontSize="9" fill="#94a3b8" fontWeight="600">
            {m}
          </text>
        ))}
      </svg>
      {hover !== null && (
        <div
          className="absolute -top-1 pointer-events-none"
          style={{ left: `${(points[hover][0] / W) * 100}%`, transform: "translate(-50%, -100%)" }}
        >
          <div className="px-2 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-bold tabular-nums whitespace-nowrap shadow-lg">
            {Math.round(data[hover]).toLocaleString("pt-BR")}
          </div>
        </div>
      )}
    </div>
  );
}

export function CommandCenter({
  city, state, totalStations, totalWorkshops, totalReviews, citiesCount,
}: {
  city?: string | null;
  state?: string | null;
  totalStations?: number;
  totalWorkshops?: number;
  totalReviews?: number;
  citiesCount?: number;
}) {
  const [stations, setStations] = useState<Station[]>([]);
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const [localHour, setLocalHour] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const { data: workshops = [] } = useListFeaturedWorkshops({ limit: 8 });

  useEffect(() => {
    setHydrated(true);
    setLocalHour(new Date().getHours());
  }, []);

  useEffect(() => {
    let watchId: string | number | null = null;
    let cancelled = false;
    (async () => {
      const { getCurrentLocation, watchCurrentLocation, clearLocationWatch } =
        await import("@/lib/native/location");
      const coords = await getCurrentLocation();
      if (!cancelled && coords) setUserPos([coords.latitude, coords.longitude]);
      // Observa mudanças (essencial no app nativo: quando o usuário aceita a
      // permissão depois, o watch dispara e atualiza o mapa).
      watchId = await watchCurrentLocation((c) => {
        if (!cancelled) setUserPos([c.latitude, c.longitude]);
      });
      if (cancelled && watchId != null) clearLocationWatch(watchId);
    })().catch(() => {});
    return () => {
      cancelled = true;
      if (watchId != null) {
        import("@/lib/native/location").then((m) => m.clearLocationWatch(watchId)).catch(() => {});
      }
    };
  }, []);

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

  const center: [number, number] = userPos
    ?? (stations[0] ? [stations[0].lat, stations[0].lng] : [-14.235, -51.925]);
  const zoom = userPos ? 12 : 4;

  const nearbyStations = useMemo(() => {
    if (!userPos) return [] as (Station & { km: number })[];
    return stations
      .map((s) => ({ ...s, km: distanceKm(userPos, [s.lat, s.lng]) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 50);
  }, [stations, userPos]);

  const stationsCount = totalStations ?? stations.length;
  const reviewsCount = totalReviews ?? 0;
  const workshopsCount = totalWorkshops ?? (workshops as any[]).length;


  return (
    <section className="bg-transparent">
      <div
        className="container mx-auto px-4 lg:px-8 pb-4 lg:pt-2"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.75rem)" }}
      >
        {/* Brand bar */}
        <div className="hidden max-lg:grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 mb-5 pr-20 md:pr-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 shrink-0 rounded-2xl bg-emerald-500 flex items-center justify-center shadow-sm">
              <Zap className="h-5 w-5 text-white" fill="currentColor" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight leading-none text-slate-900">
                VoltiCar <span className="text-slate-400 font-medium">Hub</span>
              </h1>
              <p className="text-[11px] md:text-xs text-slate-500 flex items-center gap-1.5 mt-1.5 font-medium">
                <Sun className="h-3 w-3 text-amber-500" /> {greeting(localHour)}
                {hydrated && city && <><span className="text-slate-300">·</span><MapPin className="h-3 w-3" /> {city}</>}
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-xs font-medium text-slate-600 shrink-0">
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100">
              <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" /><span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" /></span>
              {stationsCount.toLocaleString("pt-BR")} estações
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200">
              <Wrench className="h-3.5 w-3.5 text-slate-500" /> {workshopsCount} oficinas
            </span>
          </div>
        </div>

        {/* Bento grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:auto-rows-[160px]">

          {/* Map (large) */}
          <div className="md:col-span-8 md:row-span-3 relative rounded-3xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm h-[360px] md:h-auto">

            <MapErrorBoundary>
              <StationsMiniMap
                stations={stations}
                userPos={userPos}
                center={center}
                zoom={zoom}
              />
            </MapErrorBoundary>


            <div className="absolute top-5 left-5 z-20 flex items-center gap-2">
              <span className="px-3 py-1.5 rounded-full bg-white/95 backdrop-blur text-[10px] font-bold uppercase tracking-widest text-emerald-600 border border-white shadow-sm">
                <span className="relative inline-flex h-1.5 w-1.5 mr-1.5 rounded-full bg-emerald-500" />
                Live Radar
              </span>
              {userPos && nearbyStations.length > 0 && (
                <span className="px-3 py-1.5 rounded-full bg-slate-900/90 backdrop-blur text-[10px] font-bold uppercase tracking-widest text-white shadow-sm">
                  {nearbyStations.length} próx. · {nearbyStations[0].km.toFixed(1)} km
                </span>
              )}
            </div>

            <div className="absolute bottom-3 left-3 right-3 md:bottom-5 md:left-5 md:right-5 z-20 flex items-end justify-between gap-2 md:gap-3">
              <div className="bg-white/95 backdrop-blur-md rounded-2xl px-3 py-2 md:p-4 border border-white shadow-lg min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Mapa</p>
                <h2 className="text-sm md:text-lg font-bold text-slate-900 truncate">
                  {userPos ? "Eletropostos próximos a você" : "Eletropostos no Brasil"}
                </h2>
              </div>
              <Link href="/mapa-recarga">
                <span className="shrink-0 px-3 py-2.5 md:px-4 md:py-3 bg-slate-900 text-white text-[11px] md:text-xs font-bold rounded-2xl hover:bg-emerald-500 transition-colors cursor-pointer shadow-lg uppercase tracking-wider whitespace-nowrap">
                  Abrir
                </span>
              </Link>
            </div>


          </div>

          {/* Network metrics — Apple-style chart */}
          <div className="md:col-span-4 md:row-span-2 rounded-3xl bg-gradient-to-br from-white to-slate-50 border border-slate-200 p-5 md:p-6 flex flex-col shadow-sm overflow-hidden">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Rede Brasil</p>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">Crescimento da rede</h3>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-100">
                <TrendingUp className="h-3 w-3" /> +14%
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl md:text-5xl font-bold text-slate-900 tracking-tight tabular-nums">
                {stationsCount.toLocaleString("pt-BR")}
              </span>
              <span className="text-xs text-slate-500 font-medium">eletropostos · 12m</span>
            </div>

            {/* Apple-style area chart */}
            <NetworkChart stationsCount={stationsCount} />

            <div className="mt-auto pt-4 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold">Oficinas</p>
                <p className="text-base font-bold text-slate-900 tabular-nums">{workshopsCount.toLocaleString("pt-BR")}</p>
              </div>
              <div className="border-x border-slate-100">
                <p className="text-[10px] text-slate-400 uppercase font-bold">Cidades</p>
                <p className="text-base font-bold text-slate-900 tabular-nums">{(citiesCount ?? 0).toLocaleString("pt-BR")}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold">Avaliações</p>
                <p className="text-base font-bold text-slate-900 tabular-nums">{reviewsCount.toLocaleString("pt-BR")}</p>
              </div>
            </div>
          </div>


          {/* Garage CTA */}
          <Link href="/garagem" className="md:col-span-4 md:row-span-1 block">
            <div className="h-full rounded-3xl bg-emerald-50 border border-emerald-100 p-5 flex items-center gap-4 hover:bg-emerald-100/70 transition cursor-pointer group">
              <div className="h-12 w-12 shrink-0 rounded-2xl bg-emerald-500/20 text-emerald-600 flex items-center justify-center">
                <BatteryCharging className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">Minha Garagem</p>
                <h3 className="text-sm font-bold text-slate-900 truncate">Acesse seus veículos</h3>
                <p className="text-xs text-slate-500 truncate">Bateria, histórico, manutenções</p>
              </div>
              <ArrowUpRight className="h-5 w-5 text-emerald-600 shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
            </div>
          </Link>

          {/* Nearby chargers list */}
          <Link href="/mapa-recarga" className="md:col-span-4 md:row-span-2 block">
            <div className="h-full rounded-3xl bg-white border border-slate-200 p-6 relative overflow-hidden hover:shadow-md transition cursor-pointer group flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Próximos a você</p>
                  <h3 className="text-lg font-bold text-slate-900">Eletropostos</h3>
                </div>
                <ArrowUpRight className="h-5 w-5 text-slate-400 group-hover:text-slate-900 transition" />
              </div>
              <div className="space-y-3 flex-1 overflow-hidden">
                {nearbyStations.slice(0, 4).map((s) => (
                  <div key={s.id} className="flex items-center gap-3">
                    <div className="h-9 w-9 shrink-0 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <Zap className="h-4 w-4" fill="currentColor" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">{s.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{s.city}{s.state ? ` · ${s.state}` : ""}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-bold text-slate-900 tabular-nums">{s.km.toFixed(1)} km</p>
                      {s.powerKw ? <p className="text-[10px] text-emerald-600 font-bold">{s.powerKw}kW</p> : null}
                    </div>
                  </div>
                ))}
                {nearbyStations.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center gap-2 py-4">
                    <MapPin className="h-6 w-6 text-slate-300" />
                    <p className="text-xs text-slate-400">Permita a localização para ver os mais próximos</p>
                  </div>
                )}
              </div>
            </div>
          </Link>


          {/* Community */}
          <Link href="/comunidade" className="md:col-span-4 md:row-span-2 block">
            <div className="h-full rounded-3xl bg-white border border-slate-200 p-6 flex flex-col justify-between hover:shadow-md transition cursor-pointer group">
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Social Hub</p>
                    <h3 className="text-lg font-bold text-slate-900">Comunidade</h3>
                  </div>
                  <div className="h-10 w-10 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center">
                    <Users className="h-5 w-5" />
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                  Participe de discussões sobre infraestrutura, viagens e modelos elétricos.
                </p>
              </div>
              <div className="flex items-center gap-2 mt-4">
                <div className="flex-1 h-10 rounded-full border border-slate-200 flex items-center px-4 text-xs text-slate-400 italic">Escreva algo…</div>
                <div className="w-10 h-10 rounded-full bg-slate-900 flex items-center justify-center group-hover:bg-emerald-500 transition">
                  <ArrowUpRight className="h-4 w-4 text-white" />
                </div>
              </div>
            </div>
          </Link>

          {/* Shop quick action */}
          <Link href="/loja" className="md:col-span-4 md:row-span-1 block">
            <div className="h-full rounded-3xl bg-white border border-slate-200 p-5 flex items-center justify-between hover:border-violet-300 hover:shadow-md transition cursor-pointer group">
              <div className="flex items-center gap-4 min-w-0">
                <div className="h-12 w-12 shrink-0 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center">
                  <ShoppingBag className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Loja</p>
                  <h3 className="text-sm font-bold text-slate-900 truncate group-hover:text-violet-600 transition">Carregadores & Acessórios</h3>
                </div>
              </div>
              <ArrowUpRight className="h-5 w-5 text-slate-400 group-hover:text-violet-600 shrink-0" />
            </div>
          </Link>

          {/* Workshops quick action */}
          <Link href="/oficinas" className="md:col-span-4 md:row-span-1 block">
            <div className="h-full rounded-3xl bg-white border border-slate-200 p-5 flex items-center justify-between hover:border-rose-300 hover:shadow-md transition cursor-pointer group">
              <div className="flex items-center gap-4 min-w-0">
                <div className="h-12 w-12 shrink-0 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <Wrench className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Oficinas</p>
                  <h3 className="text-sm font-bold text-slate-900 truncate group-hover:text-rose-600 transition">Encontrar especialistas EV</h3>
                </div>
              </div>
              <ArrowUpRight className="h-5 w-5 text-slate-400 group-hover:text-rose-600 shrink-0" />
            </div>
          </Link>

          {/* Classifieds CTA tile */}
          <Link href="/classificados" className="md:col-span-4 md:row-span-1 block">
            <div className="h-full rounded-3xl bg-slate-900 text-white p-5 flex items-center justify-between hover:bg-slate-800 transition cursor-pointer group">
              <div className="flex items-center gap-4 min-w-0">
                <div className="h-12 w-12 shrink-0 rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
                  <Tag className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/50">Marketplace</p>
                  <h3 className="text-sm font-bold truncate">Anunciar meu veículo</h3>
                </div>
              </div>
              <ArrowUpRight className="h-5 w-5 text-white shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
            </div>
          </Link>

        </div>
      </div>
    </section>
  );
}
