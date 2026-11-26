import { useEffect, useRef } from "react";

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
      key, v: "weekly", libraries: "marker", loading: "async",
      callback: "__gmapsInitCb", language: "pt-BR", region: "BR",
    });
    if (channel) params.set("channel", channel);
    s.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    s.async = true; s.defer = true;
    s.onerror = () => reject(new Error("Falha ao carregar Google Maps"));
    document.head.appendChild(s);
  });
  return window.__gmapsLoadingPromise;
}

const stationSvg = encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'>
    <circle cx='14' cy='14' r='12' fill='#10b981' stroke='#fff' stroke-width='2'/>
    <text x='14' y='19' text-anchor='middle' font-size='14' font-weight='700' fill='#fff' font-family='system-ui'>⚡</text>
  </svg>`
);
const userSvg = encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 20 20'>
    <circle cx='10' cy='10' r='7' fill='#3b82f6' stroke='#fff' stroke-width='3'/>
  </svg>`
);

export interface MiniMapStation { id: number; lat: number; lng: number; name?: string; city?: string; state?: string; powerKw?: number; }

interface Props {
  stations: MiniMapStation[];
  userPos?: [number, number] | null;
  center?: [number, number];
  zoom?: number;
  className?: string;
  interactive?: boolean;
}

export function StationsMiniMap({
  stations, userPos, center = [-14.235, -51.925], zoom = 4, className = "h-full w-full",
  interactive = true,
}: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const userMarkerRef = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps().then(() => {
      if (cancelled || !ref.current || mapRef.current) return;
      const g = window.google;
      if (typeof g?.maps?.Map !== "function") throw new Error("Google Maps indisponível");
      const initialCenter = userPos
        ? { lat: userPos[0], lng: userPos[1] }
        : { lat: center[0], lng: center[1] };
      mapRef.current = new g.maps.Map(ref.current, {
        center: initialCenter,
        zoom: userPos ? 12 : zoom,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        zoomControl: false,
        clickableIcons: false,
        gestureHandling: interactive ? "greedy" : "none",
        disableDefaultUI: !interactive,
        keyboardShortcuts: false,
      });
    }).catch((e) => console.error("[StationsMiniMap]", e));
    return () => {
      cancelled = true;
      markersRef.current.forEach((marker) => marker.setMap(null));
      markersRef.current = [];
      userMarkerRef.current?.setMap(null);
      if (mapRef.current && window.google) window.google.maps.event.clearInstanceListeners(mapRef.current);
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // sync station markers
  useEffect(() => {
    const map = mapRef.current; if (!map || !window.google) return;
    const g = window.google;
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = stations.map((s) => new g.maps.Marker({
      position: { lat: s.lat, lng: s.lng }, map,
      icon: {
        url: "data:image/svg+xml;charset=UTF-8," + stationSvg,
        scaledSize: new g.maps.Size(28, 28),
        anchor: new g.maps.Point(14, 14),
      },
      title: s.name,
    }));
  }, [stations]);

  // user marker + fly
  useEffect(() => {
    const map = mapRef.current; if (!map || !window.google || !userPos) return;
    const g = window.google;
    const pos = { lat: userPos[0], lng: userPos[1] };
    if (!userMarkerRef.current) {
      userMarkerRef.current = new g.maps.Marker({
        position: pos, map,
        icon: {
          url: "data:image/svg+xml;charset=UTF-8," + userSvg,
          scaledSize: new g.maps.Size(20, 20),
          anchor: new g.maps.Point(10, 10),
        },
      });
    } else {
      userMarkerRef.current.setPosition(pos);
    }
    map.panTo(pos);
    if ((map.getZoom() ?? 0) < 11) map.setZoom(12);
  }, [userPos?.[0], userPos?.[1]]);

  return <div ref={ref} className={className} style={{ minHeight: 200 }} />;
}
