import { useEffect, useMemo, useState } from "react";
import { Link } from "@/components/app-router-link";
import { Zap, Navigation, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { MapErrorBoundary } from "@/components/map-error-boundary";
import { StationsMiniMap } from "@/components/stations-mini-map";

type Station = { id: number; name: string; lat: number; lng: number; city: string; state: string; powerKw: number };

function distanceKm(a: [number, number], b: [number, number]) {
  const toRad = (x: number) => (x * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Mapa de eletropostos em destaque no topo da home mobile,
 * com contagem da rede e os pontos mais próximos do usuário.
 */
export function HubMobileMap({ totalStations }: { totalStations?: number }) {
  const [stations, setStations] = useState<Station[]>([]);
  const [userPos, setUserPos] = useState<[number, number] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("charging_stations")
        .select("id,name,lat,lng,city,state,power_kw")
        .eq("is_public", true)
        .limit(800);
      if (cancelled) return;
      setStations(
        (data || []).map((r: any) => ({
          id: r.id, name: r.name, lat: r.lat, lng: r.lng,
          city: r.city, state: r.state, powerKw: r.power_kw,
        })),
      );
    })().catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { getCurrentLocation } = await import("@/lib/native/location");
      const coords = await getCurrentLocation();
      if (!cancelled && coords) setUserPos([coords.latitude, coords.longitude]);
    })().catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const nearby = useMemo(() => {
    if (!userPos) return [] as (Station & { km: number })[];
    return stations
      .map((s) => ({ ...s, km: distanceKm(userPos, [s.lat, s.lng]) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 3);
  }, [stations, userPos]);

  // Visão geral leve e determinística: somente dados reais, distribuídos pelo
  // conjunto carregado. O mapa completo continua disponível na rota Recarga.
  const overviewStations = useMemo(() => {
    if (userPos) {
      return stations
        .map((station) => ({ station, km: distanceKm(userPos, [station.lat, station.lng]) }))
        .sort((a, b) => a.km - b.km)
        .slice(0, 80)
        .map(({ station }) => station);
    }
    if (stations.length <= 100) return stations;
    const step = Math.ceil(stations.length / 100);
    return stations.filter((_, index) => index % step === 0).slice(0, 100);
  }, [stations, userPos]);

  const center: [number, number] = userPos
    ?? (stations[0] ? [stations[0].lat, stations[0].lng] : [-14.235, -51.925]);
  const total = totalStations ?? stations.length;

  return (
    <section className="lg:hidden px-3 min-[400px]:px-4">
      <div className="vc-panel overflow-hidden">
        <div className="relative h-[clamp(200px,54vw,240px)] bg-surface">
          <MapErrorBoundary>
            <StationsMiniMap
              stations={overviewStations}
              userPos={userPos}
              center={center}
              zoom={userPos ? 12 : 4}
              interactive={false}
            />
          </MapErrorBoundary>

          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-20">
            <span className="vc-chip bg-background/90 backdrop-blur-md">
              <Zap className="h-3.5 w-3.5 text-primary" fill="currentColor" />
              {total.toLocaleString("pt-BR")} eletropostos
            </span>
            {nearby.length > 0 && (
              <span className="vc-chip bg-background/90 backdrop-blur-md">
                <Navigation className="h-3.5 w-3.5 text-primary" />
                {nearby[0].km.toFixed(1)} km
              </span>
            )}
          </div>

          <Link
            href="/mapa-recarga"
            className="absolute bottom-3 right-3 z-20 vc-btn text-[13px] shadow-lg"
          >
            Abrir mapa
          </Link>
        </div>

          <div className="p-3 min-[400px]:p-4">
          <p className="vc-eyebrow">Rede de recarga</p>
          <h2 className="vc-display text-lg mt-1 break-words">
            {userPos ? "Eletropostos perto de você" : "Eletropostos no Brasil"}
          </h2>

          {nearby.length > 0 ? (
            <ul className="mt-3 divide-y divide-border">
              {nearby.map((s) => (
                <li key={s.id}>
                  <Link
                    href="/mapa-recarga"
                    className="flex items-center gap-3 py-2.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Zap className="h-4 w-4" fill="currentColor" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold truncate">{s.name}</span>
                      <span className="block text-xs text-muted-foreground truncate">
                        {s.km.toFixed(1)} km
                        {s.city ? ` · ${s.city}` : ""}
                        {s.powerKw ? ` · ${s.powerKw} kW` : ""}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground mt-2 break-words">
              Ative a localização para ver os pontos de recarga mais próximos, com potência e conector.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}