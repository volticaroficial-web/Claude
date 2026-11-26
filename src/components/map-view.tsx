import { useEffect, useRef } from "react";
import { Workshop } from "@workspace/api-client-react";
import { useEmbedMode, embedLink } from "@/hooks/use-embed-mode";

// ─── Google Maps JS loader (singleton, shared) ─────────────────────────────
declare global {
  interface Window {
    google?: any;
    __gmapsInitCb?: () => void;
    __gmapsLoadingPromise?: Promise<void>;
  }
}

function loadGoogleMaps(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.google?.maps) return Promise.resolve();
  if (window.__gmapsLoadingPromise) return window.__gmapsLoadingPromise;

  const key = (import.meta as any).env?.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY as string | undefined;
  const channel = (import.meta as any).env?.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID as string | undefined;
  if (!key) return Promise.reject(new Error("Google Maps API key não configurada"));

  window.__gmapsLoadingPromise = new Promise<void>((resolve, reject) => {
    window.__gmapsInitCb = () => resolve();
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

// ─── Marker icons (provider type / premium) ────────────────────────────────
import { providerMeta } from "@/lib/provider-types";

function workshopIcon(providerType: string, isPremium: boolean) {
  const color = providerType === "oficina" && isPremium
    ? "#facc15" // gold
    : providerMeta(providerType).hex;
  const svg = `
<svg xmlns='http://www.w3.org/2000/svg' width='32' height='40' viewBox='0 0 32 40'>
  <path d='M16 0C7 0 0 7 0 16c0 11 16 24 16 24s16-13 16-24C32 7 25 0 16 0z' fill='${color}' stroke='white' stroke-width='2'/>
  <circle cx='16' cy='15' r='5' fill='white'/>
</svg>`.trim();
  return {
    url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg),
    scaledSize: new window.google.maps.Size(32, 40),
    anchor: new window.google.maps.Point(16, 40),
  };
}

interface MapViewProps {
  workshops: Workshop[];
  center?: [number, number];
  zoom?: number;
  className?: string;
  onMarkerClick?: (workshop: Workshop) => void;
  /** Increment this value each time the container becomes visible to trigger resize+fit */
  visibilityVersion?: number;
}

function buildInfoHtml(w: Workshop, embed: boolean): string {
  const detailHref = embedLink(`/oficina/${w.slug}`, embed);
  const banner = w.bannerUrl
    ? `<div style="height:96px;width:100%;background:#f3f4f6;overflow:hidden;position:relative;border-radius:8px 8px 0 0;">
         <img src="${w.bannerUrl}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;" />
         ${w.verified ? `<span style="position:absolute;top:6px;right:6px;background:rgba(34,197,94,.92);color:#fff;font-size:10px;font-weight:600;padding:2px 6px;border-radius:999px;">Verificada</span>` : ""}
       </div>`
    : "";
  const subline = [w.neighborhood, w.city].filter(Boolean).join(", ");
  return `
    <div style="width:240px;font-family:inherit;">
      ${banner}
      <div style="padding:10px 12px 12px;">
        <h3 style="font-size:13px;font-weight:700;margin:0 0 4px;line-height:1.2;color:#111;">${escapeHtml(w.name)}</h3>
        <div style="font-size:11px;color:#6b7280;margin-bottom:6px;">${escapeHtml(subline)}</div>
        <div style="display:flex;align-items:center;gap:4px;margin-bottom:10px;font-size:11px;">
          <span style="color:#facc15;">★</span>
          <span style="font-weight:600;color:#111;">${w.avgRating.toFixed(1)}</span>
          <span style="color:#9ca3af;font-size:10px;">(${w.reviewCount})</span>
        </div>
        <a href="${detailHref}" style="display:block;text-align:center;background:#22c55e;color:#fff;font-size:12px;font-weight:600;padding:8px;border-radius:8px;text-decoration:none;">Ver detalhes</a>
      </div>
    </div>`;
}

function escapeHtml(s: string | null | undefined): string {
  if (!s) return "";
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c] as string));
}

export function MapView({
  workshops,
  center = [-15.78, -47.93],
  zoom = 5,
  className = "h-full w-full rounded-xl z-0",
  onMarkerClick,
  visibilityVersion,
}: MapViewProps) {
  const embed = useEmbedMode();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<Map<string | number, any>>(new Map());
  const infoRef = useRef<any>(null);
  const onClickRef = useRef(onMarkerClick);
  useEffect(() => { onClickRef.current = onMarkerClick; }, [onMarkerClick]);

  // Init map
  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps().then(() => {
      if (cancelled || !containerRef.current || mapRef.current) return;
      const g = window.google;
      const initialCenter = workshops.length > 0
        ? { lat: workshops[0].lat, lng: workshops[0].lng }
        : { lat: center[0], lng: center[1] };
      const initialZoom = workshops.length > 0 ? 10 : zoom;
      mapRef.current = new g.maps.Map(containerRef.current, {
        center: initialCenter,
        zoom: initialZoom,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: "greedy",
      });
      infoRef.current = new g.maps.InfoWindow();
    }).catch((e) => console.error("[GoogleMaps]", e));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync markers + fit bounds when workshops change
  useEffect(() => {
    const map = mapRef.current; if (!map || !window.google) return;
    const g = window.google;
    const existing = markersRef.current;
    const seen = new Set<string | number>();

    workshops.forEach((w) => {
      seen.add(w.id);
      const pos = { lat: w.lat, lng: w.lng };
      const isPremium = w.plan === "premium" || w.plan === "sponsored";
      let m = existing.get(w.id);
      if (!m) {
        m = new g.maps.Marker({
          position: pos, map,
          icon: workshopIcon(w.providerType ?? "oficina", isPremium),
          title: w.name,
        });
        m.addListener("click", () => {
          if (onClickRef.current) {
            onClickRef.current(w);
          } else if (infoRef.current) {
            infoRef.current.setContent(buildInfoHtml(w, embed));
            infoRef.current.open({ anchor: m, map });
          }
        });
        existing.set(w.id, m);
      } else {
        m.setPosition(pos);
        m.setIcon(workshopIcon(w.providerType ?? "oficina", isPremium));
      }
    });
    existing.forEach((m, id) => {
      if (!seen.has(id)) { m.setMap(null); existing.delete(id); }
    });

    // Fit bounds
    if (workshops.length === 1) {
      map.setCenter({ lat: workshops[0].lat, lng: workshops[0].lng });
      map.setZoom(Math.max(map.getZoom() ?? 0, 13));
    } else if (workshops.length > 1) {
      const b = new g.maps.LatLngBounds();
      workshops.forEach((w) => b.extend({ lat: w.lat, lng: w.lng }));
      map.fitBounds(b, 48);
    }
  }, [workshops, embed]);

  // Visibility resize
  useEffect(() => {
    const map = mapRef.current; if (!map || !window.google) return;
    const t = setTimeout(() => {
      window.google.maps.event.trigger(map, "resize");
      if (workshops.length > 1) {
        const b = new window.google.maps.LatLngBounds();
        workshops.forEach((w) => b.extend({ lat: w.lat, lng: w.lng }));
        map.fitBounds(b, 48);
      } else if (workshops.length === 1) {
        map.setCenter({ lat: workshops[0].lat, lng: workshops[0].lng });
      }
    }, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibilityVersion]);

  return <div ref={containerRef} className={className} style={{ minHeight: 200 }} />;
}
