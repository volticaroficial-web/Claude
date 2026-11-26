import { useEffect, useRef, useState } from "react";

// ─── Google Maps JS loader (singleton) ─────────────────────────────────────
declare global {
  interface Window {
    google?: any;
    __gmapsInitCb?: () => void;
    __gmapsLoadingPromise?: Promise<void>;
  }
}

function loadGoogleMaps(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (typeof window.google?.maps?.Map === "function") return Promise.resolve();
  if (window.__gmapsLoadingPromise) return window.__gmapsLoadingPromise;

  const key = (import.meta as any).env?.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY as string | undefined;
  const channel = (import.meta as any).env?.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID as string | undefined;
  if (!key) return Promise.reject(new Error("Google Maps API key não configurada"));

  window.__gmapsLoadingPromise = new Promise<void>((resolve, reject) => {
    window.__gmapsInitCb = () => {
      if (typeof window.google?.maps?.Map === "function") resolve();
      else reject(new Error("Google Maps indisponível"));
    };
    const s = document.createElement("script");
    const params = new URLSearchParams({
      key,
      v: "weekly",
      libraries: "marker",
      loading: "async",
      callback: "__gmapsInitCb",
      language: "pt-BR",
      region: "BR",
    });
    if (channel) params.set("channel", channel);
    s.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    s.async = true;
    s.defer = true;
    s.onerror = () => reject(new Error("Falha ao carregar Google Maps"));
    document.head.appendChild(s);
  });
  return window.__gmapsLoadingPromise;
}

export interface GMapBounds {
  minLat: number; maxLat: number; minLng: number; maxLng: number;
}

export interface GMapStation {
  id: number;
  lat: number;
  lng: number;
  status: string;
  isVerified: boolean;
}

interface GoogleMapViewProps {
  stations: GMapStation[];
  userLat?: number;
  userLng?: number;
  routeOriginLat?: number;
  routeOriginLng?: number;
  routeDestLat?: number;
  routeDestLng?: number;
  routeLine?: [number, number][];
  flyToCityPoints?: { lat: number; lng: number }[];
  /** Bump to trigger fly-to user location */
  locateVersion?: number;
  visibilityVersion?: number;
  onBoundsChange?: (b: GMapBounds) => void;
  onStationClick?: (id: number) => void;
}

const STATUS_HEX: Record<string, string> = {
  available: "#22c55e",
  occupied: "#f59e0b",
  maintenance: "#ef4444",
  offline: "#9ca3af",
  pending: "#eab308",
};

function stationIcon(status: string, verified: boolean) {
  const color = STATUS_HEX[status] || "#22c55e";
  // Simple bolt SVG marker
  const svg = `
<svg xmlns='http://www.w3.org/2000/svg' width='36' height='44' viewBox='0 0 36 44'>
  <path d='M18 0C8 0 0 8 0 18c0 12 18 26 18 26s18-14 18-26C36 8 28 0 18 0z' fill='${color}' stroke='white' stroke-width='2'/>
  <path d='M19 9l-7 12h5l-1 8 7-12h-5l1-8z' fill='white'/>
  ${verified ? `<circle cx='28' cy='9' r='6' fill='#22c55e' stroke='white' stroke-width='2'/><path d='M25 9l2 2 4-4' stroke='white' stroke-width='2' fill='none' stroke-linecap='round' stroke-linejoin='round'/>` : ""}
</svg>`.trim();
  return {
    url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg),
    scaledSize: new window.google.maps.Size(36, 44),
    anchor: new window.google.maps.Point(18, 44),
  };
}

function dotIcon(color: string, size = 16) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'><circle cx='${size/2}' cy='${size/2}' r='${size/2-3}' fill='${color}' stroke='white' stroke-width='3'/></svg>`;
  return {
    url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg),
    scaledSize: new window.google.maps.Size(size, size),
    anchor: new window.google.maps.Point(size/2, size/2),
  };
}

export function GoogleMapView(props: GoogleMapViewProps) {
  const {
    stations, userLat, userLng,
    routeOriginLat, routeOriginLng, routeDestLat, routeDestLng,
    routeLine, flyToCityPoints,
    locateVersion, visibilityVersion,
    onBoundsChange, onStationClick,
  } = props;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const stationMarkersRef = useRef<Map<number, any>>(new Map());
  const stationMarkerStateRef = useRef<Map<number, string>>(new Map());
  const userMarkerRef = useRef<any>(null);
  const originMarkerRef = useRef<any>(null);
  const destMarkerRef = useRef<any>(null);
  const polylineRef = useRef<any>(null);
  const boundsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loadError, setLoadError] = useState(false);

  const onBoundsRef = useRef(onBoundsChange);
  const onClickRef = useRef(onStationClick);
  useEffect(() => { onBoundsRef.current = onBoundsChange; }, [onBoundsChange]);
  useEffect(() => { onClickRef.current = onStationClick; }, [onStationClick]);

  // Init map
  useEffect(() => {
    let cancelled = false;
    setLoadError(false);
    loadGoogleMaps().then(() => {
      if (cancelled || !containerRef.current || mapRef.current) return;
      const g = window.google;
      if (typeof g?.maps?.Map !== "function") throw new Error("Google Maps indisponível");
      mapRef.current = new g.maps.Map(containerRef.current, {
        center: { lat: -23.55, lng: -46.63 },
        zoom: 11,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: "greedy",
      });
      mapRef.current.addListener("idle", () => {
        if (!onBoundsRef.current) return;
        if (boundsTimerRef.current) clearTimeout(boundsTimerRef.current);
        boundsTimerRef.current = setTimeout(() => {
          const b = mapRef.current.getBounds();
          if (!b) return;
          const ne = b.getNorthEast(); const sw = b.getSouthWest();
          onBoundsRef.current?.({
            minLat: sw.lat(), maxLat: ne.lat(),
            minLng: sw.lng(), maxLng: ne.lng(),
          });
        }, 350);
      });
    }).catch((e) => {
      console.error("[GoogleMaps]", e);
      if (!cancelled) setLoadError(true);
    });
    return () => {
      cancelled = true;
      if (boundsTimerRef.current) clearTimeout(boundsTimerRef.current);
      stationMarkersRef.current.forEach((marker) => marker.setMap(null));
      stationMarkersRef.current.clear();
      stationMarkerStateRef.current.clear();
      userMarkerRef.current?.setMap(null);
      originMarkerRef.current?.setMap(null);
      destMarkerRef.current?.setMap(null);
      polylineRef.current?.setMap(null);
      if (mapRef.current && window.google) {
        window.google.maps.event.clearInstanceListeners(mapRef.current);
      }
      mapRef.current = null;
    };
  }, []);

  // Station markers (diff update)
  useEffect(() => {
    const map = mapRef.current; if (!map || !window.google) return;
    const existing = stationMarkersRef.current;
    const seen = new Set<number>();
    stations.forEach((s) => {
      seen.add(s.id);
      let m = existing.get(s.id);
      if (!m) {
        m = new window.google.maps.Marker({
          position: { lat: s.lat, lng: s.lng },
          map,
          icon: stationIcon(s.status, s.isVerified),
        });
        m.addListener("click", () => onClickRef.current?.(s.id));
        existing.set(s.id, m);
        stationMarkerStateRef.current.set(s.id, `${s.status}:${s.isVerified}:${s.lat}:${s.lng}`);
      } else {
        const nextState = `${s.status}:${s.isVerified}:${s.lat}:${s.lng}`;
        if (stationMarkerStateRef.current.get(s.id) !== nextState) {
          m.setIcon(stationIcon(s.status, s.isVerified));
          m.setPosition({ lat: s.lat, lng: s.lng });
          stationMarkerStateRef.current.set(s.id, nextState);
        }
      }
    });
    existing.forEach((m, id) => {
      if (!seen.has(id)) { m.setMap(null); existing.delete(id); stationMarkerStateRef.current.delete(id); }
    });
  }, [stations]);

  // User marker
  useEffect(() => {
    const map = mapRef.current; if (!map || !window.google) return;
    if (userLat && userLng) {
      if (!userMarkerRef.current) {
        userMarkerRef.current = new window.google.maps.Marker({
          position: { lat: userLat, lng: userLng }, map, icon: dotIcon("#3b82f6", 18), zIndex: 999,
        });
      } else {
        userMarkerRef.current.setPosition({ lat: userLat, lng: userLng });
      }
    } else if (userMarkerRef.current) {
      userMarkerRef.current.setMap(null); userMarkerRef.current = null;
    }
  }, [userLat, userLng]);

  // Route markers + line
  useEffect(() => {
    const map = mapRef.current; if (!map || !window.google) return;
    const upd = (ref: React.MutableRefObject<any>, lat?: number, lng?: number, color = "#22c55e") => {
      if (lat && lng) {
        if (!ref.current) ref.current = new window.google.maps.Marker({ position: { lat, lng }, map, icon: dotIcon(color, 16) });
        else ref.current.setPosition({ lat, lng });
      } else if (ref.current) { ref.current.setMap(null); ref.current = null; }
    };
    upd(originMarkerRef, routeOriginLat, routeOriginLng, "#22c55e");
    upd(destMarkerRef, routeDestLat, routeDestLng, "#ef4444");

    if (polylineRef.current) { polylineRef.current.setMap(null); polylineRef.current = null; }
    if (routeLine && routeLine.length > 1) {
      polylineRef.current = new window.google.maps.Polyline({
        path: routeLine.map(([lat, lng]) => ({ lat, lng })),
        strokeColor: "#3b82f6", strokeOpacity: 0.8, strokeWeight: 4, map,
      });
    }
  }, [routeOriginLat, routeOriginLng, routeDestLat, routeDestLng, routeLine]);

  // Locate trigger
  useEffect(() => {
    const map = mapRef.current; if (!map || !locateVersion) return;
    if (userLat && userLng) { map.panTo({ lat: userLat, lng: userLng }); map.setZoom(14); }
  }, [locateVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  // Visibility resize
  useEffect(() => {
    const map = mapRef.current; if (!map || !window.google) return;
    const t = setTimeout(() => window.google.maps.event.trigger(map, "resize"), 150);
    return () => clearTimeout(t);
  }, [visibilityVersion]);

  // WebViews antigas nem sempre notificam o Maps quando a área útil muda
  // (rotação, barras do sistema ou bottom nav). O observer mantém o canvas
  // sincronizado com o contêiner sem recriar mapa e marcadores.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (mapRef.current && window.google) {
          window.google.maps.event.trigger(mapRef.current, "resize");
        }
      });
    });
    observer.observe(container);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  // Fly to city
  useEffect(() => {
    const map = mapRef.current; if (!map || !window.google || !flyToCityPoints || flyToCityPoints.length === 0) return;
    if (flyToCityPoints.length === 1) {
      map.panTo({ lat: flyToCityPoints[0].lat, lng: flyToCityPoints[0].lng });
      map.setZoom(13);
    } else {
      const b = new window.google.maps.LatLngBounds();
      flyToCityPoints.forEach((p) => b.extend({ lat: p.lat, lng: p.lng }));
      map.fitBounds(b, 64);
    }
  }, [flyToCityPoints]);

  if (loadError) {
    return (
      <div className="grid h-full min-h-[200px] w-full place-items-center bg-muted px-6 text-center">
        <div>
          <p className="text-sm font-semibold text-foreground">Não foi possível carregar o mapa</p>
          <p className="mt-1 text-xs text-muted-foreground">Verifique sua conexão e abra esta tela novamente.</p>
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className="h-full min-h-[200px] w-full" />;
}
