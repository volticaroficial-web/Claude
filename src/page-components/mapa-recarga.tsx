import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/integrations/supabase/client";
import { waLink, waMessages } from "@/lib/whatsapp";
import { HubMobileMenu } from "@/components/hub/hub-mobile-menu";

// Map snake_case Supabase row to the camelCase ChargingStation interface used in this page.
function mapStation(r: any): any {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    lat: r.lat,
    lng: r.lng,
    address: r.address,
    city: r.city,
    state: r.state,
    powerKw: r.power_kw,
    connectorType: r.connector_type,
    priceType: r.price_type,
    pricePerKwh: r.price_per_kwh,
    pricePerHour: r.price_per_hour,
    status: r.status,
    hours: r.hours,
    isVerified: r.is_verified,
    isPublic: r.is_public,
    phone: r.phone,
    whatsapp: r.whatsapp,
    submittedByType: r.submitted_by_type,
    workshopId: r.workshop_id,
    ocmId: r.ocm_id,
    ratingAvg: r.rating_avg,
    ratingCount: r.rating_count ?? 0,
    network: r.network,
  };
}

import { GoogleMapView } from "@/components/google-map-view";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger, DrawerClose,
} from "@/components/ui/drawer";
import { Slider } from "@/components/ui/slider";
import { canContinueTrip, estimateArrivalAt, selectedSuggestions, summarizeChosenStops } from "@/lib/trip-planner/selection";
import { VehiclePicker } from "@/components/trip-planner/vehicle-picker";
import {
  Zap, MapPin, Navigation, Filter, X, ChevronRight, BatteryCharging,
  Clock, Phone, CheckCircle, AlertCircle, Wrench, Plus, List, SlidersHorizontal,
  DollarSign, Car, Route, ArrowRight, ArrowDown, Search, ChevronDown,
  Star, ThumbsDown, Send, ChevronUp,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { MapErrorBoundary } from "@/components/map-error-boundary";
import { useUserVehicles, useBrands, useModelsByBrand, useVersionsByModel, useAddVehicle } from "@/hooks/use-garage";
import { useServerFn } from "@tanstack/react-start";
import { planRoute, saveRoute, suggestPlaces, resolvePlace, type PlannedRoute } from "@/lib/route-planner.functions";
import { formatBRL } from "@/lib/format";
import { DRIVING_STYLES, SAFETY_MARGIN, safeRangeKm, kmPerKwh, type DrivingStyleId } from "@/lib/driving-style";
import { useAuth } from "@/hooks/use-auth";
import { submitStationReview } from "@/lib/station-reviews.functions";
import { Link } from "@tanstack/react-router";
import type { NativeLocationWatchId } from "@/lib/native/location";
import { VehicleReportCard } from "@/components/vehicle-report-card";
import { FileSearch } from "lucide-react";
import { TripTimeline } from "@/components/trip-planner/trip-timeline";
import { shareTripText, startNavigationUrl, navAppUrl, type NavApp } from "@/lib/trip-planner/navigation";
import { useState as useNavState } from "react";
import { suggestStops } from "@/lib/trip-planner/suggest";
import type { TripPlan } from "@/lib/trip-planner/plan";
import { toast } from "sonner";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ─── Types ─────────────────────────────────────────────────────────────────
interface ChargingStation {
  id: number;
  name: string;
  description: string | null;
  lat: number;
  lng: number;
  address: string;
  city: string;
  state: string;
  powerKw: number;
  connectorType: string;
  priceType: string;
  pricePerKwh: number | null;
  pricePerHour: number | null;
  status: string;
  hours: string | null;
  isVerified: boolean;
  isPublic: boolean;
  phone: string | null;
  whatsapp: string | null;
  submittedByType: string;
  workshopId: number | null;
  ocmId: string | null;
  ratingAvg: number | null;
  ratingCount: number;
  network: string | null;
}

// ─── Session ID helper (anonymous, persisted in localStorage) ─────────────
function getSessionId(): string {
  let sid = localStorage.getItem("voltcar_session_id");
  if (!sid) {
    sid = crypto.randomUUID();
    localStorage.setItem("voltcar_session_id", sid);
  }
  return sid;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function connectorLabel(t: string) {
  const map: Record<string, string> = {
    tipo2: "Tipo 2",
    ccs: "CCS",
    chademo: "CHAdeMO",
    tesla: "Tesla",
    schuko: "Schuko",
    j1772: "J1772",
  };
  return map[t] || t;
}

function statusLabel(s: string) {
  const map: Record<string, string> = {
    available: "Disponível",
    occupied: "Ocupado",
    maintenance: "Manutenção",
    offline: "Offline",
    pending: "Pendente de verificação",
  };
  return map[s] || s;
}

function statusBadge(s: string) {
  const map: Record<string, string> = {
    available: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    occupied: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    maintenance: "bg-red-500/10 text-red-500 border-red-500/20",
    offline: "bg-gray-500/10 text-gray-500 border-gray-500/20",
    pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  };
  return map[s] || "bg-muted text-muted-foreground";
}

function priceLabel(t: string, price: number | null) {
  if (t === "free") return "Grátis";
  if (t === "per_kwh" && price) return `R$ ${price}/kWh`;
  if (t === "per_hour" && price) return `R$ ${price}/h`;
  if (t === "paid") return "Pago";
  return "Grátis";
}

function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ─── Geocoding (OpenStreetMap Nominatim) ─────────────────────────────────────
async function geocode(address: string): Promise<{ lat: number; lng: number } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address + ", Brasil")}&limit=1`;
  const r = await fetch(url, { headers: { "Accept-Language": "pt-BR" } });
  const data = await r.json();
  if (!Array.isArray(data) || data.length === 0) return null;
  return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
}

// ─── Planejamento de paradas sobre o traçado REAL da rota ────────────────────
// A rota vem do servidor (OSRM, rodovias reais). Aqui só escolhemos onde parar,
// respeitando a autonomia informada e a carga mínima de chegada.
export type RouteStop = {
  station: ChargingStation;
  routeKm: number;      // km acumulados na rota até a parada
  detourKm: number;     // desvio do traçado até o eletroposto
  arrivalPct: number;   // % de bateria ao chegar na parada
  departPct: number;    // % de bateria ao sair da parada
  addedKwh: number;     // energia colocada nesta parada
};

export type RouteReport = {
  distanceKm: number;
  durationMin: number;
  chargingMin: number;
  energyKwh: number;
  energyCost: number;
  pricePerKwh: number;
  tolls: PlannedRoute["tolls"];
  tollTotal: number | null;
  tollMissingFare: number;
  tollEstimate: number | null;
  arrivalPct: number;
  unreachable: boolean;
  origin: PlannedRoute["origin"];
  dest: PlannedRoute["dest"];
};

function findStopsOnPolyline(
  polyline: [number, number][],
  stations: ChargingStation[],
  opts: {
    rangeKm: number;       // autonomia total (100% → 0%)
    startPct: number;      // carga na saída
    arrivalPct: number;    // carga mínima de chegada
    chargeToPct: number;   // até quanto recarrega em cada parada
    batteryKwh: number;
    maxDetourKm: number;
  }
): { stops: RouteStop[]; unreachable: boolean; totalKm: number } {
  const cum: number[] = [0];
  for (let i = 1; i < polyline.length; i++) {
    const a = polyline[i - 1]!, b = polyline[i]!;
    cum.push(cum[i - 1]! + haversine(a[0], a[1], b[0], b[1]));
  }
  const totalKm = cum[cum.length - 1] ?? 0;

  // Candidatos: eletropostos a até maxDetourKm do traçado
  const candidates: { st: ChargingStation; km: number; detour: number }[] = [];
  const step = Math.max(1, Math.floor(polyline.length / 800));
  for (const st of stations) {
    let best = Infinity, bestKm = 0;
    for (let i = 0; i < polyline.length; i += step) {
      const p = polyline[i]!;
      const d = haversine(p[0], p[1], st.lat, st.lng);
      if (d < best) { best = d; bestKm = cum[i]!; }
    }
    if (best <= opts.maxDetourKm) candidates.push({ st, km: bestKm, detour: best });
  }
  candidates.sort((a, b) => a.km - b.km);

  const stops: RouteStop[] = [];
  const pctPerKm = 100 / opts.rangeKm;
  let posKm = 0;
  let pct = opts.startPct;
  let guard = 0;

  while (guard++ < 30) {
    const reachKm = ((pct - opts.arrivalPct) / 100) * opts.rangeKm;
    if (posKm + reachKm >= totalKm) break; // chega ao destino

    const window = candidates.filter((c) => c.km > posKm + 5 && c.km <= posKm + reachKm);
    if (window.length === 0) return { stops, unreachable: true, totalKm };

    // Prefere o mais distante dentro do alcance; entre os 3 últimos, o de maior potência
    const tail = window.slice(-3);
    const chosen = tail.reduce((a, b) => ((b.st.powerKw ?? 0) > (a.st.powerKw ?? 0) ? b : a), tail[tail.length - 1]!);

    const legKm = chosen.km - posKm;
    const arrival = pct - legKm * pctPerKm;
    const added = ((opts.chargeToPct - arrival) / 100) * opts.batteryKwh;
    stops.push({
      station: chosen.st,
      routeKm: chosen.km,
      detourKm: chosen.detour,
      arrivalPct: Math.max(0, Math.round(arrival)),
      departPct: opts.chargeToPct,
      addedKwh: Math.max(0, added),
    });
    posKm = chosen.km;
    pct = opts.chargeToPct;
  }

  return { stops, unreachable: false, totalKm };
}

interface MapBounds { minLat: number; maxLat: number; minLng: number; maxLng: number }

// ─── Campo de endereço com sugestões (Google Places via backend) ───────────
export type PlaceValue = { label: string; lat: number; lng: number };

function LocationCombobox({ label, placeholder, value, onChange, userLat, userLng, allowMyLocation }: {
  label: string;
  placeholder: string;
  value: PlaceValue | null;
  onChange: (v: PlaceValue | null, text: string) => void;
  userLat?: number;
  userLng?: number;
  allowMyLocation?: boolean;
}) {
  const [text, setText] = useState(value?.label ?? "");
  const [suggestions, setSuggestions] = useState<Array<{ placeId: string; label: string }>>([]);
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const suggestFn = useServerFn(suggestPlaces);
  const resolveFn = useServerFn(resolvePlace);
  const sessionRef = useRef<string>(crypto.randomUUID());
  const seqRef = useRef(0);

  // Quando o valor vem de fora (GPS, escolha, rota favorita), reflete no campo
  const pickedRef = useRef<string>("");
  useEffect(() => {
    if (value?.label) pickedRef.current = value.label;
    setText(value?.label ?? "");
  }, [value?.label]);

  useEffect(() => {
    // Não reabre a lista para o texto recém-escolhido
    if (pickedRef.current && text === pickedRef.current) { setSuggestions([]); setOpen(false); return; }
    const q = text.trim();
    if (q.length < 2) { setSuggestions([]); return; }
    const seq = ++seqRef.current;
    const t = setTimeout(async () => {
      try {
        const rows = await suggestFn({
          data: {
            input: q,
            sessionToken: sessionRef.current,
            ...(userLat !== undefined && userLng !== undefined ? { lat: userLat, lng: userLng } : {}),
          },
        });
        if (seq === seqRef.current) { setSuggestions(rows); setOpen(true); }
      } catch { /* sugestões são complemento; erro não bloqueia digitação */ }
    }, 300);
    return () => clearTimeout(t);
  }, [text]);

  const pick = async (s: { placeId: string; label: string }) => {
    pickedRef.current = s.label;
    setOpen(false);
    setSuggestions([]);
    setText(s.label);
    onChange(null, s.label);
    try {
      const r = await resolveFn({ data: { placeId: s.placeId, sessionToken: sessionRef.current } });
      sessionRef.current = crypto.randomUUID(); // encerra a sessão de autocomplete
      if (r) onChange({ label: r.label || s.label, lat: r.lat, lng: r.lng }, r.label || s.label);
    } catch { /* sem coordenada, o servidor geocodifica pelo texto */ }
  };

  const useMyLocation = async () => {
    setLocating(true);
    try {
      const { getCurrentLocation } = await import("@/lib/native/location");
      const coords = await getCurrentLocation();
      if (coords) {
        onChange({ label: "Minha localização", lat: coords.latitude, lng: coords.longitude }, "Minha localização");
        setOpen(false);
      }
    } catch { /* sem GPS, usuário digita */ }
    setLocating(false);
  };

  return (
    <div className="space-y-1 relative">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <Input
        placeholder={placeholder}
        value={text}
        autoFocus={false}
        enterKeyHint="search"
        autoComplete="off"
        onChange={(e) => {
          const t = e.target.value;
          setText(t);
          if (!value || t !== value.label) onChange(null, t);
        }}
        onFocus={() => { if (suggestions.length > 0) setOpen(true); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && suggestions.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 top-full mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden max-h-56 overflow-y-auto">
          {suggestions.map((s) => (
            <li key={s.placeId}>
              <button
                type="button"
                className="w-full text-left px-3 py-2.5 text-xs hover:bg-muted/60 flex items-center gap-2"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
              >
                <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate">{s.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {allowMyLocation && (
        <button
          type="button"
          onClick={useMyLocation}
          disabled={locating}
          className="text-xs text-primary flex items-center gap-1 underline underline-offset-2"
        >
          <Navigation className="w-3 h-3" /> {locating ? "Localizando..." : "Usar minha localização"}
        </button>
      )}
    </div>
  );
}

// ─── Station card (list item) ──────────────────────────────────────────────
function StationCard({ station, onClick, userLat, userLng }: {
  station: ChargingStation;
  onClick: () => void;
  userLat?: number;
  userLng?: number;
}) {
  const [, navigate] = useLocation();
  const distance = userLat && userLng ? haversine(userLat, userLng, station.lat, station.lng).toFixed(1) : null;

  return (
    <button
      onClick={onClick}
      className="w-full text-left bg-card border border-border rounded-xl p-3 hover:border-primary/40 transition-all group"
    >
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${
          station.status === "available" ? "bg-emerald-500/10" :
          station.status === "occupied" ? "bg-amber-500/10" :
          station.status === "maintenance" ? "bg-red-500/10" : "bg-gray-500/10"
        }`}>
          <Zap className={`w-5 h-5 ${
            station.status === "available" ? "text-emerald-500" :
            station.status === "occupied" ? "text-amber-500" :
            station.status === "maintenance" ? "text-red-500" : "text-gray-500"
          }`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-sm text-foreground truncate">{station.name}</h3>
            {station.isVerified && (
              <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            )}
          </div>
          <p className="text-muted-foreground text-xs mt-0.5 line-clamp-1">{station.address}</p>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <Badge variant="outline" className={`text-[10px] h-5 px-1.5 ${statusBadge(station.status)}`}>
              {statusLabel(station.status)}
            </Badge>
            <Badge variant="outline" className="text-[10px] h-5 px-1.5 bg-blue-500/10 text-blue-500 border-blue-500/20">
              {station.powerKw} kW
            </Badge>
            <Badge variant="outline" className="text-[10px] h-5 px-1.5 bg-violet-500/10 text-violet-500 border-violet-500/20">
              {connectorLabel(station.connectorType)}
            </Badge>
            {distance && (
              <Badge variant="outline" className="text-[10px] h-5 px-1.5 bg-muted text-muted-foreground">
                {distance} km
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1.5">
            {station.ratingAvg !== null && station.ratingAvg !== undefined && station.ratingCount > 0 && (
              <div className="flex items-center gap-1">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                <span className="text-xs font-semibold text-amber-600">{station.ratingAvg.toFixed(1)}</span>
                <span className="text-[10px] text-muted-foreground">({station.ratingCount})</span>
              </div>
            )}
            <div className="flex items-center gap-1 bg-emerald-500/5 px-1.5 py-0.5 rounded border border-emerald-500/10">
              <CheckCircle className="w-3 h-3 text-emerald-500" />
              <span className="text-[10px] font-bold text-emerald-600">Check-in OK</span>
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary shrink-0 mt-1 transition-colors" />
      </div>
    </button>
  );
}

// ─── Star rating display ──────────────────────────────────────────────────
function StarDisplay({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          style={{ width: size, height: size }}
          className={n <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}
        />
      ))}
    </span>
  );
}

// ─── Inline review form ───────────────────────────────────────────────────
function ReviewForm({ stationId, onSaved }: { stationId: number; onSaved: (avg: number, count: number) => void }) {
  const { user } = useAuth();
  const submit = useServerFn(submitStationReview);
  const [reviewError, setReviewError] = useState("");
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [hasDefect, setHasDefect] = useState(false);
  const [defectType, setDefectType] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit() {
    if (!rating || !user) return;
    setSaving(true);
    setReviewError("");
    try {
      await submit({ data: { stationId, rating, comment: comment.trim(), hasDefect, defectType } });
      // Pending reviews do not change the displayed public rating.
      setDone(true);
      setOpen(false);
    } catch (e) {
      setReviewError(e instanceof Error ? e.message : "Não foi possível enviar a avaliação.");
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-700 space-y-0.5">
        <div className="flex items-center gap-1.5 font-medium">
          <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> Avaliação recebida!
        </div>
        <p className="text-amber-600/80">Será publicada após revisão da nossa equipe.</p>
      </div>
    );
  }

  if (!user) return <Button variant="link" size="sm" asChild><Link to="/entrar">Entrar para avaliar</Link></Button>;

  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-xs text-primary hover:underline font-medium"
      >
        <Star className="w-3 h-3" />
        Avaliar este posto
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      {open && (
        <div className="mt-2 p-3 bg-muted/40 rounded-xl space-y-2.5 border border-border/40">
          {/* Stars selector */}
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                onMouseEnter={() => setHover(n)}
                onMouseLeave={() => setHover(0)}
                onClick={() => setRating(n)}
                className="p-0.5"
              >
                <Star
                  className={`w-6 h-6 transition-colors ${
                    n <= (hover || rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"
                  }`}
                />
              </button>
            ))}
            {rating > 0 && (
              <span className="ml-1 text-xs text-muted-foreground">
                {["", "Péssimo", "Ruim", "Regular", "Bom", "Ótimo"][rating]}
              </span>
            )}
          </div>

          {/* Comment */}
          <Textarea
            placeholder="Comentário opcional..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="text-xs h-16 resize-none"
          />

          {/* Defect toggle */}
          <div className="flex items-center gap-2">
            <input
              id={`defect-${stationId}`}
              type="checkbox"
              checked={hasDefect}
              onChange={(e) => { setHasDefect(e.target.checked); if (!e.target.checked) setDefectType(""); }}
              className="rounded border-border"
            />
            <Label htmlFor={`defect-${stationId}`} className="text-xs text-muted-foreground cursor-pointer flex items-center gap-1">
              <ThumbsDown className="w-3 h-3" /> Reportar problema
            </Label>
          </div>

          {hasDefect && (
            <select
              value={defectType}
              onChange={(e) => setDefectType(e.target.value)}
              className="w-full text-xs rounded-md border border-input bg-background px-2 py-1.5"
            >
              <option value="">Selecione o problema...</option>
              <option value="broken_connector">Conector danificado</option>
              <option value="out_of_service">Fora de serviço</option>
              <option value="wrong_info">Informação incorreta</option>
              <option value="closed">Local fechado</option>
              <option value="other">Outro</option>
            </select>
          )}

          {reviewError && <p role="alert" className="text-xs text-destructive">{reviewError}</p>}
          <Button
            size="sm"
            className="w-full h-8 text-xs"
            disabled={!rating || saving}
            onClick={handleSubmit}
          >
            <Send className="w-3 h-3 mr-1" />
            {saving ? "Enviando..." : "Enviar avaliação"}
          </Button>
        </div>
      )}
    </div>
  );
}

function StationPopup({
  station,
  onRatingUpdate,
}: {
  station: ChargingStation;
  onRatingUpdate?: (id: number, avg: number, count: number) => void;
}) {
  const [localAvg, setLocalAvg] = useState(station.ratingAvg);
  const [localCount, setLocalCount] = useState(station.ratingCount);

  return (
    <div className="w-[320px] p-0 -m-3">
      <div className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-sm leading-tight">{station.name}</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">{station.address}, {station.city} — {station.state}</p>
            {station.network && (
              <p className="text-[10px] text-primary/70 mt-0.5 font-medium">{station.network}</p>
            )}
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            {station.isVerified ? (
              <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px] h-5 px-1.5">
                <CheckCircle className="w-3 h-3 mr-0.5" /> Verificado
              </Badge>
            ) : (
              <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-[10px] h-5 px-1.5">
                <AlertCircle className="w-3 h-3 mr-0.5" /> Não verificado
              </Badge>
            )}
          </div>
        </div>

        {/* Rating row */}
        {(localAvg !== null && localAvg !== undefined && localCount > 0) ? (
          <div className="flex items-center gap-1.5 mb-2">
            <StarDisplay value={localAvg} />
            <span className="text-xs font-semibold text-amber-600">{localAvg.toFixed(1)}</span>
            <span className="text-[10px] text-muted-foreground">({localCount} {localCount === 1 ? "avaliação" : "avaliações"})</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 mb-2">
            <StarDisplay value={0} size={12} />
            <span className="text-[10px] text-muted-foreground">Sem avaliações ainda</span>
          </div>
        )}

        {/* Status bar */}
        <div className="flex items-center gap-2 mb-3">
          <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium ${
            station.status === "available" ? "bg-emerald-100 text-emerald-700" :
            station.status === "occupied" ? "bg-amber-100 text-amber-700" :
            station.status === "maintenance" ? "bg-orange-100 text-orange-700" :
            "bg-red-100 text-red-700"
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${
              station.status === "available" ? "bg-emerald-500" :
              station.status === "occupied" ? "bg-amber-500" :
              station.status === "maintenance" ? "bg-orange-500" : "bg-red-500"
            }`} />
            {statusLabel(station.status)}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {station.submittedByType === "ocm" ? "Open Charge Map" :
             station.submittedByType === "user" ? "Enviado por usuário" : "Oficina parceira"}
          </span>
        </div>

        {/* Description */}
        {station.description && (
          <p className="text-xs text-muted-foreground mb-3">{station.description}</p>
        )}

        {/* Specs grid */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className="bg-muted/40 rounded-xl p-2 text-center">
            <BatteryCharging className="w-4 h-4 text-blue-500 mx-auto mb-1" />
            <p className="text-xs font-bold">{station.powerKw} kW</p>
            <p className="text-[10px] text-muted-foreground">Potência</p>
          </div>
          <div className="bg-muted/40 rounded-xl p-2 text-center">
            <Zap className="w-4 h-4 text-violet-500 mx-auto mb-1" />
            <p className="text-xs font-bold">{connectorLabel(station.connectorType)}</p>
            <p className="text-[10px] text-muted-foreground">Conector</p>
          </div>
          <div className="bg-muted/40 rounded-xl p-2 text-center">
            <DollarSign className="w-4 h-4 text-emerald-500 mx-auto mb-1" />
            <p className="text-xs font-bold">
              {station.priceType === "free" ? "Grátis" :
               station.priceType === "per_kwh" ? `R$${station.pricePerKwh}/kWh` :
               station.priceType === "per_hour" ? `R$${station.pricePerHour}/h` : "Pago"}
            </p>
            <p className="text-[10px] text-muted-foreground">Preço</p>
          </div>
        </div>

        {/* Hours & contact */}
        <div className="space-y-1.5 mb-3">
          {station.hours && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3 w-3 text-muted-foreground/60" />
              <span>Horário: {station.hours}</span>
            </div>
          )}
          {station.phone && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Phone className="h-3 w-3 text-muted-foreground/60" />
              <span>{station.phone}</span>
            </div>
          )}
          {station.whatsapp && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Phone className="h-3 w-3 text-emerald-500" />
              <span className="text-emerald-600">WhatsApp: {station.whatsapp}</span>
            </div>
          )}
        </div>

        {/* Review form */}
        <div className="border-t border-border/40 pt-2.5 mb-3">
          <ReviewForm
            stationId={station.id}
            onSaved={(avg, count) => {
              setLocalAvg(avg);
              setLocalCount(count);
              onRatingUpdate?.(station.id, avg, count);
            }}
          />
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <Button
            size="sm"
            className="flex-1 h-9 text-xs bg-primary hover:bg-primary/90"
            onClick={() => {
              const url = `https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lng}`;
              window.open(url, "_blank");
            }}
          >
            <Navigation className="w-3 h-3 mr-1" /> Navegar
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9 text-xs"
            onClick={() => {
              const url = `https://www.google.com/maps/search/?api=1&query=${station.lat},${station.lng}`;
              window.open(url, "_blank");
            }}
          >
            <MapPin className="w-3 h-3 mr-1" /> Ver no Maps
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Selected station panel ───────────────────────────────────────────────────
function SelectedStationPanel({
  station,
  onClose,
  onRatingUpdate,
  onNavigate,
}: {
  station: ChargingStation;
  onClose: () => void;
  onRatingUpdate: (id: number, avg: number, count: number) => void;
  onNavigate: (path: string) => void;
}) {
  const [localAvg, setLocalAvg] = useState(station.ratingAvg);
  const [localCount, setLocalCount] = useState(station.ratingCount);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLocalAvg(station.ratingAvg);
    setLocalCount(station.ratingCount);
  }, [station.id, station.ratingAvg, station.ratingCount]);

  // Quando um eletroposto é selecionado, garantir que o card de detalhes
  // fique totalmente visível na viewport (sem o usuário precisar rolar).
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const t = window.setTimeout(() => {
      const rect = el.getBoundingClientRect();
      const vv = window.visualViewport;
      const viewportH = vv?.height ?? window.innerHeight;
      const viewportTop = vv?.offsetTop ?? 0;
      const safeBottom = 96; // bottom-nav + folga
      const visibleBottom = viewportTop + viewportH - safeBottom;
      const visibleTop = viewportTop + 8;
      let delta = 0;
      if (rect.bottom > visibleBottom) {
        delta = rect.bottom - visibleBottom;
      } else if (rect.top < visibleTop) {
        delta = rect.top - visibleTop;
      }
      if (Math.abs(delta) > 4) {
        window.scrollBy({ top: delta, behavior: "smooth" });
      }
    }, 180);
    return () => window.clearTimeout(t);
  }, [station.id]);

  const statusDot: Record<string, string> = {
    available: "bg-emerald-500",
    occupied: "bg-amber-500",
    maintenance: "bg-orange-500",
    offline: "bg-red-500",
    pending: "bg-yellow-500",
  };
  const statusPill: Record<string, string> = {
    available: "bg-emerald-100 text-emerald-700",
    occupied: "bg-amber-100 text-amber-700",
    maintenance: "bg-orange-100 text-orange-700",
    offline: "bg-red-100 text-red-700",
    pending: "bg-yellow-100 text-yellow-700",
  };

  return (
    <div ref={panelRef} className="absolute bottom-0 left-0 right-0 z-[400] md:bottom-4 md:left-4 md:right-auto md:w-[380px] bg-card border border-border rounded-t-2xl md:rounded-2xl shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col">
      {/* Drag handle (mobile) */}
      <div className="md:hidden flex justify-center pt-2 pb-1 shrink-0">
        <div className="w-10 h-1 bg-muted-foreground/20 rounded-full" />
      </div>

      <div className="overflow-y-auto">
        <div className="p-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 mb-1">
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-base leading-tight">{station.name}</h3>
              <p className="text-muted-foreground text-xs mt-0.5">
                {station.address}{station.city ? `, ${station.city}` : ""}{station.state ? ` — ${station.state}` : ""}
              </p>
              {station.network && (
                <p className="text-[11px] text-primary/70 mt-0.5 font-medium">{station.network}</p>
              )}
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              {station.isVerified ? (
                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 font-medium">
                  <CheckCircle className="w-3 h-3" /> Verificado
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/20 font-medium">
                  <AlertCircle className="w-3 h-3" /> Não verificado
                </span>
              )}
              <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg mt-0.5">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
          </div>

          {/* Rating */}
          {(localAvg !== null && localAvg !== undefined && (localCount ?? 0) > 0) ? (
            <div className="flex items-center gap-1.5 mb-2">
              <span className="inline-flex items-center gap-0.5">
                {[1,2,3,4,5].map((n) => (
                  <Star key={n} className={`w-3.5 h-3.5 ${n <= Math.round(localAvg!) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`} />
                ))}
              </span>
              <span className="text-xs font-semibold text-amber-600">{localAvg!.toFixed(1)}</span>
              <span className="text-[10px] text-muted-foreground">({localCount} {localCount === 1 ? "avaliação" : "avaliações"})</span>
            </div>
          ) : (
            <div className="flex items-center gap-1 mb-2">
              {[1,2,3,4,5].map((n) => <Star key={n} className="w-3 h-3 text-muted-foreground/20" />)}
              <span className="text-[10px] text-muted-foreground ml-1">Sem avaliações ainda</span>
            </div>
          )}

          {/* Status pill */}
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <span className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full font-medium ${statusPill[station.status] ?? "bg-muted text-muted-foreground"}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${statusDot[station.status] ?? "bg-gray-400"}`} />
              {statusLabel(station.status)}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-primary/8 text-primary border border-primary/15 font-medium">
              {priceLabel(station.priceType, station.pricePerKwh ?? station.pricePerHour)}
            </span>
          </div>

          {/* Specs grid */}
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="bg-muted/50 rounded-xl p-2.5 text-center">
              <BatteryCharging className="w-4 h-4 text-blue-500 mx-auto mb-1" />
              <p className="text-xs font-bold">{station.powerKw} kW</p>
              <p className="text-[10px] text-muted-foreground">Potência</p>
            </div>
            <div className="bg-muted/50 rounded-xl p-2.5 text-center">
              <Zap className="w-4 h-4 text-violet-500 mx-auto mb-1" />
              <p className="text-xs font-bold">{connectorLabel(station.connectorType)}</p>
              <p className="text-[10px] text-muted-foreground">Conector</p>
            </div>
            <div className="bg-muted/50 rounded-xl p-2.5 text-center">
              <DollarSign className="w-4 h-4 text-emerald-500 mx-auto mb-1" />
              <p className="text-xs font-bold">
                {station.priceType === "free" ? "Grátis" :
                 station.priceType === "per_kwh" ? `R$${station.pricePerKwh}/kWh` :
                 station.priceType === "per_hour" ? `R$${station.pricePerHour}/h` : "Pago"}
              </p>
              <p className="text-[10px] text-muted-foreground">Preço</p>
            </div>
          </div>

          {/* Extra info */}
          <div className="space-y-1.5 mb-3">
            {station.hours && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="w-3 h-3 shrink-0" /> {station.hours}
              </div>
            )}
            {station.phone && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Phone className="w-3 h-3 shrink-0" /> {station.phone}
              </div>
            )}
            {station.whatsapp && (
              <button
                onClick={() => { const h = waLink(station.whatsapp, waMessages.posto(station.name)); if (h) window.open(h, "_blank"); }}
                className="flex items-center gap-1.5 text-xs text-emerald-600 hover:underline"
              >
                <Phone className="w-3 h-3 shrink-0 text-emerald-500" /> WhatsApp: {station.whatsapp}
              </button>
            )}
            {station.description && (
              <p className="text-xs text-muted-foreground pt-0.5">{station.description}</p>
            )}
          </div>

          {/* Review form */}
          <div className="border-t border-border/40 pt-3 mb-3">
            <ReviewForm
              stationId={station.id}
              onSaved={(avg, count) => {
                setLocalAvg(avg);
                setLocalCount(count);
                onRatingUpdate(station.id, avg, count);
              }}
            />
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              className="flex-1 h-10 bg-primary hover:bg-primary/90 text-sm"
              onClick={() => {
                window.open(`https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lng}`, "_blank");
              }}
            >
              <Navigation className="w-4 h-4 mr-1.5" /> Traçar rota
            </Button>
            <Button
              variant="outline"
              className="h-10 px-3 text-xs font-semibold"
              onClick={() => {
                window.open(`https://www.google.com/maps/search/?api=1&query=${station.lat},${station.lng}`, "_blank");
              }}
            >
              <MapPin className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="outline"
              className="h-10 px-3 text-xs font-semibold"
              onClick={() => onNavigate(`/eletroposto/${station.id}`)}
            >
              Detalhes
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────
export default function MapaRecarga() {
  const [, navigate] = useLocation();
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [listPage, setListPage] = useState(1);
  const [mapBounds, setMapBounds] = useState<MapBounds | null>(null);
  const LIST_PAGE_SIZE = 50;
  const handleBoundsChange = useCallback((b: MapBounds) => setMapBounds(b), []);
  const [userLat, setUserLat] = useState<number | undefined>();
  const [userLng, setUserLng] = useState<number | undefined>();
  const [selectedStation, setSelectedStation] = useState<ChargingStation | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [visibilityVersion, setVisibilityVersion] = useState(0);
  const { user } = useAuth();
  const { data: vehicles } = useUserVehicles();

  // Route planner
  const [showRoutePlanner, setShowRoutePlanner] = useState(false);
  const [routeOrigin, setRouteOrigin] = useState("");
  const [routeDest, setRouteDest] = useState("");
  const [routeOriginLat, setRouteOriginLat] = useState<number | null>(null);
  const [routeOriginLng, setRouteOriginLng] = useState<number | null>(null);
  const [routeDestLat, setRouteDestLat] = useState<number | null>(null);
  const [routeDestLng, setRouteDestLng] = useState<number | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("");
  const [manualRange, setManualRange] = useState<number>(300);
  const [batteryKwh, setBatteryKwh] = useState<number>(60);
  const [saidaPct, setSaidaPct] = useState<number>(80);
  const [chegadaPct, setChegadaPct] = useState<number>(20);
  const [routeStops, setRouteStops] = useState<RouteStop[]>([]);
  const [routeSuggestions, setRouteSuggestions] = useState<RouteStop[]>([]);
  const [selectedStopIds, setSelectedStopIds] = useState<number[]>([]);
  const [tripPlan, setTripPlan] = useState<TripPlan | null>(null);
  const [recommendedIds, setRecommendedIds] = useState<number[]>([]);
  const [routeBase, setRouteBase] = useState<PlannedRoute | null>(null);
  const [routeConfirmed, setRouteConfirmed] = useState(false);
  const routeRequestRef = useRef(0);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string>("");
  const [routeLine, setRouteLine] = useState<[number, number][]>([]);
  // Campos editáveis (texto) — permitem apagar e digitar livremente
  const [rangeText, setRangeText] = useState<string>("300");
  const [batteryText, setBatteryText] = useState<string>("60");
  const [priceText, setPriceText] = useState<string>("2,00");
  const [chargeToPct, setChargeToPct] = useState<number>(80);
  const [drivingStyle, setDrivingStyle] = useState<DrivingStyleId>("normal");
  // Paradas intermediárias escolhidas pelo usuário (ordem da viagem)
  const [waypoints, setWaypoints] = useState<Array<{ id: string; sel: PlaceValue | null; text: string }>>([]);
  const [routeWaypoints, setRouteWaypoints] = useState<Array<{ lat: number; lng: number; label: string; routeKm: number }>>([]);
  const safeRange = safeRangeKm(manualRange, drivingStyle);
  const styleKmPerKwh = kmPerKwh(manualRange, batteryKwh, drivingStyle);
  const [routeReport, setRouteReport] = useState<RouteReport | null>(null);
  const reportRef = useRef<HTMLDivElement | null>(null);
  const [routeSaved, setRouteSaved] = useState(false);
  const saveRouteFn = useServerFn(saveRoute);
  const planRouteFn = useServerFn(planRoute);
  // Origem/destino resolvidos pelas sugestões (com coordenada) ou texto puro
  const [originSel, setOriginSel] = useState<PlaceValue | null>(null);
  const [destSel, setDestSel] = useState<PlaceValue | null>(null);
  // De onde vieram autonomia/capacidade (veículo da garagem ou digitação)
  const [vehicleDataSource, setVehicleDataSource] = useState<string | null>(null);
  const vehiclePreselectedRef = useRef(false);

  // Ao abrir o planejador, pré-seleciona o veículo padrão e preenche os dados
  useEffect(() => {
    if (!showRoutePlanner) { vehiclePreselectedRef.current = false; return; }
    if (vehiclePreselectedRef.current || !vehicles || vehicles.length === 0) return;
    vehiclePreselectedRef.current = true;
    const def = vehicles.find((v) => v.vehicle.isDefault) ?? vehicles[0];
    if (!def) return;
    setSelectedVehicleId(String(def.vehicle.id));
    const name = def.vehicle.nickname || `${def.brand?.name ?? def.vehicle.brandText ?? ""} ${def.model?.name ?? def.vehicle.modelText ?? ""}`.trim();
    let filled = false;
    if (def.version?.rangeKm) { setManualRange(def.version.rangeKm); setRangeText(String(def.version.rangeKm)); filled = true; }
    if (def.version?.batteryKwh) { setBatteryKwh(def.version.batteryKwh); setBatteryText(String(def.version.batteryKwh)); filled = true; }
    setVehicleDataSource(filled ? `Preenchido pelo veículo ${name}` : `${name} não tem autonomia/capacidade cadastradas — confira em Ajustes do veículo.`);
  }, [showRoutePlanner, vehicles]);

  // Plate lookup drawer
  const [showPlateDrawer, setShowPlateDrawer] = useState(false);
  const [plateInput, setPlateInput] = useState("");
  const [plateForLookup, setPlateForLookup] = useState("");

  // Inline vehicle add (inside route planner)
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [avBrandId, setAvBrandId] = useState<number | null>(null);
  const [avModelId, setAvModelId] = useState<number | null>(null);
  const [avVersionId, setAvVersionId] = useState<number | null>(null);
  const [avNickname, setAvNickname] = useState("");
  const { data: avBrands } = useBrands();
  const { data: avModels } = useModelsByBrand(avBrandId);
  const { data: avVersions } = useVersionsByModel(avModelId);
  const addVehicle = useAddVehicle();

  // Any change to the journey invalidates the previously confirmed itinerary.
  useEffect(() => {
    routeRequestRef.current += 1;
    setRouteConfirmed(false);
    setRouteReport(null);
    setRouteBase(null);
    setRouteSuggestions([]);
    setSelectedStopIds([]);
    setRouteStops([]); setTripPlan(null); setRecommendedIds([]);
    setRouteLine([]);
    setRouteSaved(false);
    setRouteError("");
  }, [routeOrigin, routeDest, originSel, destSel, waypoints, selectedVehicleId, safeRange, batteryKwh, saidaPct, chegadaPct, chargeToPct, priceText]);

  const updateChosenRoute = (planned: PlannedRoute, chosen: RouteStop[], confirmed: boolean) => {
    const vehicle = vehicles?.find((v) => String(v.vehicle.id) === selectedVehicleId);
    const { trip, positions } = summarizeChosenStops({
      polyline: planned.polyline, distanceKm: planned.distanceKm,
      stops: chosen.map((s) => ({ lat: s.station.lat, lng: s.station.lng, name: s.station.name, powerKw: s.station.powerKw ?? null })),
      startPct: saidaPct, reservePct: chegadaPct, chargeToPct, rangeKm: safeRange,
      batteryKwh, vehicleMaxKw: vehicle?.version?.dcChargingKw ?? null, destName: planned.dest.label,
    });
    setRouteStops(chosen.map((s, i) => ({
      ...s, routeKm: positions[i]?.km ?? s.routeKm,
      arrivalPct: trip.legs[i]?.arrivePct ?? s.arrivalPct,
      departPct: trip.legs[i]?.charge?.toPct ?? trip.legs[i]?.arrivePct ?? s.departPct,
      addedKwh: trip.legs[i]?.charge?.addedKwh ?? 0,
    })));
    const energyKwh = styleKmPerKwh > 0 ? planned.distanceKm / styleKmPerKwh : 0;
    const price = Number(priceText.replace(",", ".")) || 0;
    setRouteReport({
      distanceKm: planned.distanceKm, durationMin: planned.durationMin,
      chargingMin: trip.chargingMin, energyKwh, energyCost: energyKwh * price, pricePerKwh: price,
      tolls: planned.tolls, tollTotal: planned.tollTotal, tollMissingFare: planned.tollMissingFare,
      tollEstimate: planned.tollEstimate, arrivalPct: trip.arrivalPct, unreachable: !trip.safe,
      origin: planned.origin, dest: planned.dest,
    });
    setTripPlan(trip);
    setRouteConfirmed(confirmed);
    setRouteSaved(false);
    return trip.safe;
  };

  // Open planner from URL param (?planner=1) or custom event
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("planner") === "1") {
      console.log("[recarga] abrindo planner via URL ?planner=1");
      setShowRoutePlanner(true);
      window.history.replaceState({}, "", window.location.pathname);
    }
    const handler = () => {
      console.log("[recarga] abrindo planner via CustomEvent");
      try {
        setShowRoutePlanner(true);
      } catch (err) {
        console.error("[recarga] falha ao abrir planner", err);
      }
    };
    window.addEventListener("open-route-planner", handler);
    return () => window.removeEventListener("open-route-planner", handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Log lifecycle do planner (diagnóstico iOS)
  useEffect(() => {
    console.log("[recarga] planner: showRoutePlanner =", showRoutePlanner);
  }, [showRoutePlanner]);


  // Sutil convite a apoiar (a partir da 3ª abertura do mapa).
  useEffect(() => {
    import("@/lib/support-nudge").then((m) => m.maybeShowSupportNudge("map_opened")).catch(() => {});
    import("@/lib/rate-nudge").then((m) => m.maybeRequestReview("station_visited")).catch(() => {});
  }, []);

  const locationWatchIdRef = useRef<NativeLocationWatchId | null>(null);

  // NÃO inicia watch de localização automaticamente.
  // O usuário precisa apertar o botão de "Minha localização" (handleLocate)
  // para o mapa centralizar na posição atual. Assim, ao pesquisar outra
  // cidade, o mapa não volta sozinho para o GPS.
  // Cleanup do watch ao desmontar (caso tenha sido iniciado via handleLocate).
  useEffect(() => {
    return () => {
      const id = locationWatchIdRef.current;
      locationWatchIdRef.current = null;
      if (id != null) {
        import("@/lib/native/location").then(({ clearLocationWatch }) => clearLocationWatch(id)).catch(() => {});
      }
    };
  }, []);

  // Filters
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterConnector, setFilterConnector] = useState<string>("");
  const [filterMinPower, setFilterMinPower] = useState<number>(0);
  const [filterPrice, setFilterPrice] = useState<string>("");
  const [filterCity, setFilterCity] = useState<string>(
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("cidade") || ""
      : "",
  );
  const [recentCities, setRecentCities] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("voltcar_recent_cities") || "[]"); } catch { return []; }
  });
  const [showCitySuggestions, setShowCitySuggestions] = useState(false);
  const [flyToCityName, setFlyToCityName] = useState<string>("");
  const cityInputRef = useRef<HTMLDivElement>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showDesktopFilters, setShowDesktopFilters] = useState(false);

  // Detecta se o wrapper do Vaul deixou transform preso após fechar Drawer (bug iOS)
  useEffect(() => {
    if (showFilters) return;
    const t = setTimeout(() => {
      const wrapper = document.querySelector("[data-vaul-drawer-wrapper]") as HTMLElement | null;
      if (wrapper) {
        const cs = getComputedStyle(wrapper);
        if (cs.transform && cs.transform !== "none") {
          console.warn("[recarga] Vaul deixou transform preso após fechar Drawer:", cs.transform);
          wrapper.style.transform = "none";
        }
      }
    }, 500);
    return () => clearTimeout(t);
  }, [showFilters]);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState("");

  async function handleLocate() {
    setLocating(true);
    setLocateError("");
    toast.loading("Obtendo sua localização…", { id: "locate" });
    try {
      const { getCurrentLocation, requestLocationPermission, watchCurrentLocation } = await import("@/lib/native/location");
      // No nativo, força o pedido de permissão; no web é no-op.
      await requestLocationPermission();
      const coords = await getCurrentLocation();
      if (coords) {
        setUserLat(coords.latitude);
        setUserLng(coords.longitude);
        setVisibilityVersion((v) => v + 1);
        // Fire-and-forget: iniciar o watch NÃO deve bloquear o retorno.
        // Se `watchPosition` do CoreLocation pendurar, o toast e o botão
        // ficariam travados para o usuário.
        if (locationWatchIdRef.current == null) {
          watchCurrentLocation((liveCoords) => {
            setUserLat(liveCoords.latitude);
            setUserLng(liveCoords.longitude);
          })
            .then((id) => { locationWatchIdRef.current = id; })
            .catch(() => {});
        }
        toast.success("Localização encontrada!", { id: "locate" });
      } else {
        const msg = "Não foi possível obter sua localização. Verifique se a permissão está habilitada.";
        setLocateError(msg);
        toast.error(msg, { id: "locate" });
      }
    } catch (err) {
      console.warn("[mapa-recarga] handleLocate failed", err);
      const msg = "Erro ao obter localização.";
      setLocateError(msg);
      toast.error(msg, { id: "locate" });
    } finally {
      setLocating(false);
      // Garantia extra: dismiss o toast de loading caso algo escape.
      setTimeout(() => toast.dismiss("locate"), 100);
    }
  }

  // Ao abrir a página, centraliza automaticamente na região do usuário (uma vez).
  // Não roda quando o usuário chegou com busca por cidade (?cidade=), para não
  // sequestrar o mapa. Falha silenciosa: se recusar ou o GPS não responder,
  // o mapa continua na visão geral.
  const autoLocatedRef = useRef(false);
  useEffect(() => {
    if (autoLocatedRef.current) return;
    if (filterCity) return;
    autoLocatedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        const { getCurrentLocation } = await import("@/lib/native/location");
        const coords = await getCurrentLocation();
        if (cancelled || !coords) return;
        setUserLat(coords.latitude);
        setUserLng(coords.longitude);
        setVisibilityVersion((v) => v + 1);
      } catch {
        /* sem localização: mantém visão geral */
      }
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // Fetch stations once per filter change. Map movement must never re-download
  // the entire national dataset: on older Android WebViews that caused repeated
  // allocations, marker recreation and eventual process termination.
  useEffect(() => {
    setLoading(true);
    setListPage(1);
    const params = new URLSearchParams();
    if (filterStatus) params.append("status", filterStatus);
    if (filterConnector) params.append("connectorType", filterConnector);
    if (filterMinPower > 0) params.append("minPower", String(filterMinPower));
    if (filterPrice) params.append("priceType", filterPrice);
    if (filterCity) params.append("city", filterCity);

    // Always search all of Brazil — 1.365 stations is light enough without bbox.
    // Bounding box was only useful when there were 9k+ duplicate records.
    params.append("limit", "2000");

    let cancelled = false;
    (async () => {
      // PostgREST limita respostas a 1000 linhas — paginamos via range()
      const PAGE = 1000;
      const all: any[] = [];
      for (let from = 0; from < 10000; from += PAGE) {
        let q = supabase
          .from("charging_stations")
          .select("*")
          .eq("is_public", true)
          .order("id", { ascending: true })
          .range(from, from + PAGE - 1);
        if (filterStatus) q = q.eq("status", filterStatus);
        if (filterConnector) q = q.eq("connector_type", filterConnector);
        if (filterMinPower > 0) q = q.gte("power_kw", filterMinPower);
        if (filterPrice) q = q.eq("price_type", filterPrice);
        // city filter applied client-side (accent + whitespace insensitive) after fetch
        const { data, error } = await q;
        if (error) {
          console.error("charging_stations fetch:", error);
          break;
        }
        if (!data || data.length === 0) break;
        all.push(...data);
        if (data.length < PAGE) break;
      }
      // Client-side accent-insensitive city filter (fallback for typed input without accents)
      const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      const filtered = filterCity
        ? all.filter((r) => {
            const t = norm(filterCity);
            return (
              (r.city && norm(r.city).includes(t)) ||
              (r.name && norm(r.name).includes(t)) ||
              (r.network && norm(r.network).includes(t))
            );
          })
        : all;
      if (!cancelled) setStations(filtered.map(mapStation));
    })()
      .catch((error) => console.error("charging_stations fetch:", error))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterStatus, filterConnector, filterMinPower, filterPrice, filterCity]);

  // Renderiza somente marcadores dentro da área visível. A lista continua com
  // todos os dados reais; o limite protege memória/GPU sem fabricar estações.
  const mapStations = useMemo(() => {
    const inView = mapBounds
      ? stations.filter((station) =>
          station.lat >= mapBounds.minLat && station.lat <= mapBounds.maxLat &&
          station.lng >= mapBounds.minLng && station.lng <= mapBounds.maxLng)
      : stations;
    return inView.slice(0, 250);
  }, [stations, mapBounds]);
  const mapMarkerData = useMemo(
    () => mapStations.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, status: s.status, isVerified: s.isVerified })),
    [mapStations],
  );

  // Sort by distance if user location available
  const sortedStations = useMemo(() => {
    if (!userLat || !userLng) return stations;
    return [...stations].sort((a, b) => {
      const da = haversine(userLat, userLng, a.lat, a.lng);
      const db = haversine(userLat, userLng, b.lat, b.lng);
      return da - db;
    });
  }, [stations, userLat, userLng]);

  // Paginated slice for the list panel
  const pagedStations = useMemo(
    () => sortedStations.slice(0, listPage * LIST_PAGE_SIZE),
    [sortedStations, listPage]
  );
  const hasMoreStations = pagedStations.length < sortedStations.length;

  // Filter options
  const connectors = ["tipo2", "ccs", "chademo", "tesla", "schuko", "j1772"];
  const statuses = ["available", "occupied", "maintenance", "offline"];
  const priceTypes = ["free", "per_kwh", "per_hour", "paid"];
  const powerTiers = [
    { value: 0,   label: "Qualquer",     sub: "" },
    { value: 7,   label: "7+ kW",        sub: "AC Lento" },
    { value: 22,  label: "22+ kW",       sub: "Semi-rápido" },
    { value: 50,  label: "50+ kW",       sub: "Rápido" },
    { value: 100, label: "100+ kW",      sub: "Ultra-rápido" },
    { value: 150, label: "150+ kW",      sub: "HPC" },
  ];

  const activeFilterCount = [
    filterStatus, filterConnector, filterPrice, filterCity
  ].filter(Boolean).length + (filterMinPower > 0 ? 1 : 0);

  // Dynamic filter counts from currently loaded stations
  const statusCounts = useMemo(() =>
    statuses.reduce((acc, s) => ({ ...acc, [s]: stations.filter(st => st.status === s).length }), {} as Record<string, number>),
    [stations]
  );
  const connectorCounts = useMemo(() =>
    connectors.reduce((acc, c) => ({ ...acc, [c]: stations.filter(st => st.connectorType === c).length }), {} as Record<string, number>),
    [stations]
  );
  const priceCounts = useMemo(() =>
    priceTypes.reduce((acc, p) => ({ ...acc, [p]: stations.filter(st => st.priceType === p).length }), {} as Record<string, number>),
    [stations]
  );
  const citiesFromData = useMemo(() =>
    [...new Set(stations.map(s => s.city).filter(Boolean))].sort(),
    [stations]
  );

  // Persist full unfiltered station list + cities for autocomplete and fly-to
  const [allStations, setAllStations] = useState<typeof stations>([]);
  const [allCities, setAllCities] = useState<string[]>([]);

  const flyToCityPoints = useMemo(() => {
    if (!flyToCityName) return undefined;
    const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const target = norm(flyToCityName);
    return allStations
      .filter((s: any) => s.city && norm(s.city) === target && s.lat && s.lng)
      .map((s: any) => ({ lat: s.lat as number, lng: s.lng as number }));
  }, [flyToCityName, allStations]);

  // Title-case normalizer Unicode-safe: capitaliza só a 1ª letra de cada palavra
  // separada por espaços/hífens, sem mexer nas letras acentuadas restantes.
  const normalizeCityDisplay = (s: string) =>
    s
      .trim()
      .replace(/\s*[-–]\s*[A-Za-z]{2}\s*$/g, "") // remove sufixo " - SP" / "-MT"
      .replace(/\s+/g, " ")
      .toLocaleLowerCase("pt-BR")
      .split(/(\s|-)/)
      .map((part) =>
        part && /^\S/.test(part)
          ? part.charAt(0).toLocaleUpperCase("pt-BR") + part.slice(1)
          : part
      )
      .join("");

  useEffect(() => {
    if (!filterCity && stations.length > 0) {
      setAllStations(stations);
      // Deduplicate by normalized name, keep the normalized (title-case) version
      const seen = new Set<string>();
      const unique: string[] = [];
      for (const s of stations) {
        if (!s.city) continue;
        const norm = normalizeCityDisplay(s.city);
        if (!seen.has(norm)) { seen.add(norm); unique.push(norm); }
      }
      setAllCities(unique.sort());
    }
  }, [stations, filterCity]);

  // Accent + case insensitive normalizer for autocomplete matching
  const normalizeStr = (s: string) =>
    s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

  const citySuggestions = useMemo(() => {
    if (!filterCity || filterCity.length < 2) return [];
    const q = normalizeStr(filterCity);
    const pool = allCities.length > 0 ? allCities : citiesFromData;
    return pool.filter((c) => normalizeStr(c).includes(q)).slice(0, 8);
  }, [allCities, citiesFromData, filterCity]);

  function statusChipStyle(s: string, active: boolean) {
    const map: Record<string, { a: string; i: string; dot: string }> = {
      available:   { a: "bg-emerald-500 text-white border-emerald-600",   i: "bg-emerald-50 text-emerald-700 border-emerald-200",   dot: "bg-emerald-500" },
      occupied:    { a: "bg-amber-500 text-white border-amber-600",       i: "bg-amber-50 text-amber-700 border-amber-200",         dot: "bg-amber-500" },
      maintenance: { a: "bg-orange-500 text-white border-orange-600",     i: "bg-orange-50 text-orange-700 border-orange-200",      dot: "bg-orange-500" },
      offline:     { a: "bg-slate-500 text-white border-slate-600",       i: "bg-slate-100 text-slate-600 border-slate-300",        dot: "bg-slate-400" },
    };
    const c = map[s] ?? map.offline;
    return { chip: active ? c.a : c.i, dot: c.dot };
  }

  function connectorIcon(c: string) {
    if (c === "ccs" || c === "chademo") return "⚡";
    if (c === "tesla") return "⌁";
    return "🔌";
  }

  function priceChipStyle(active: boolean) {
    return active ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground";
  }

  return (
    <Layout hubHeader={false}>
      <h1 className="sr-only">Mapa de Eletropostos no Brasil — Pontos de Recarga para Carros Elétricos</h1>
      <div className="charging-map-viewport min-h-[360px] relative flex flex-col md:flex-row overflow-hidden">

        {/* ── Mobile controls ─────────────────────────────────────── */}
        <div
          className="md:hidden absolute top-3 left-2 right-2 z-[500] flex flex-col gap-2"
        >
          {/* Linha 1 — busca por cidade (estilo app de mapas) */}
          <div className="relative flex items-center gap-2">
            <HubMobileMenu className="h-11 w-11" />
            <div className="flex min-w-0 flex-1 items-center gap-2 h-11 rounded-2xl bg-background/95 backdrop-blur-md border border-border/60 shadow-lg px-3.5">
              <Search className="w-4 h-4 text-muted-foreground shrink-0" />
              <input
                placeholder="Buscar cidade ou eletroposto"
                value={filterCity}
                onChange={(e) => { setFilterCity(e.target.value); setShowCitySuggestions(true); }}
                onFocus={() => setShowCitySuggestions(true)}
                onBlur={() => setTimeout(() => setShowCitySuggestions(false), 150)}
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              {filterCity && (
                <button onClick={() => setFilterCity("")} aria-label="Limpar busca" className="shrink-0 text-muted-foreground">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {showCitySuggestions && citySuggestions.length > 0 && (
              <ul className="absolute left-[52px] right-0 top-[46px] z-[600] bg-background border border-border rounded-2xl shadow-xl overflow-hidden">
                {citySuggestions.slice(0, 6).map((city) => (
                  <li key={city}>
                    <button
                      type="button"
                      onMouseDown={() => {
                        setFilterCity(city);
                        setFlyToCityName(city);
                        setShowCitySuggestions(false);
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm flex items-center gap-2 active:bg-muted"
                    >
                      <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <span className="truncate">{city}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Linha 2 — ações rápidas roláveis */}
          <div className="grid grid-cols-3 gap-2 pb-1">

          {/* Lista de postos */}
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger asChild>
              <Button variant="secondary" size="sm" className="shadow-lg gap-1.5 rounded-full bg-background/95 backdrop-blur-md border border-border/60 h-9 px-2 min-w-0">
                <List className="w-4 h-4" />
                <span className="text-sm font-semibold whitespace-nowrap">Lista</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[88vw] sm:w-[380px] p-0 flex flex-col">
              <div className="p-4 border-b shrink-0">
                <h2 className="font-bold text-base">Pontos de Recarga</h2>
                <p className="text-muted-foreground text-sm">{stations.length} encontrado{stations.length !== 1 ? "s" : ""}</p>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {pagedStations.map((s) => (
                  <StationCard key={s.id} station={s} userLat={userLat} userLng={userLng}
                    onClick={() => { setSelectedStation(s); setSidebarOpen(false); }} />
                ))}
                {stations.length === 0 && !loading && (
                  <p className="text-center text-muted-foreground text-sm py-8">Nenhum posto encontrado</p>
                )}
                {hasMoreStations && (
                  <button
                    onClick={() => setListPage((p) => p + 1)}
                    className="w-full py-2.5 text-sm text-primary font-medium border border-primary/30 rounded-xl hover:bg-primary/5 transition-colors"
                  >
                    Carregar mais ({sortedStations.length - pagedStations.length} restantes)
                  </button>
                )}
              </div>
            </SheetContent>
          </Sheet>

          {/* Filtros dinâmicos → Drawer inferior */}
          <Drawer open={showFilters} onOpenChange={setShowFilters}>
            <DrawerTrigger asChild>
              <Button variant="secondary" size="sm" className="shadow-lg gap-1.5 rounded-full bg-background/95 backdrop-blur-md border border-border/60 h-9 px-3.5 shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
                <span className="text-sm font-semibold whitespace-nowrap">Filtros</span>
                {activeFilterCount > 0 && (
                  <span className="bg-primary text-primary-foreground text-[10px] font-bold h-4 w-4 flex items-center justify-center rounded-full">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            </DrawerTrigger>
            <DrawerContent className="max-h-[82dvh] flex flex-col">
              {/* Header do Drawer */}
              <div className="px-4 pt-4 pb-3 border-b shrink-0 flex items-center justify-between">
                <div>
                  <p className="font-bold text-base flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-primary" /> Filtros
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {stations.length} posto{stations.length !== 1 ? "s" : ""} encontrado{stations.length !== 1 ? "s" : ""}
                    {activeFilterCount > 0 && ` · ${activeFilterCount} filtro${activeFilterCount > 1 ? "s" : ""} ativo${activeFilterCount > 1 ? "s" : ""}`}
                  </p>
                </div>
                {activeFilterCount > 0 && (
                  <button
                    onClick={() => { setFilterStatus(""); setFilterConnector(""); setFilterPrice(""); setFilterMinPower(0); setFilterCity(""); }}
                    className="text-xs text-destructive font-semibold border border-destructive/30 px-2.5 py-1 rounded-lg"
                  >
                    Limpar tudo
                  </button>
                )}
              </div>

              <div className="overflow-y-auto flex-1 px-4 py-5 space-y-6">

                {/* ── Status ── */}
                <div>
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Status do posto</p>
                  <div className="grid grid-cols-2 gap-2">
                    {statuses.map((s) => {
                      const active = filterStatus === s;
                      const { chip, dot } = statusChipStyle(s, active);
                      const count = statusCounts[s] ?? 0;
                      return (
                        <button
                          key={s}
                          onClick={() => setFilterStatus(active ? "" : s)}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border font-medium text-sm transition-all ${chip} ${count === 0 ? "opacity-40" : ""}`}
                        >
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dot}`} />
                          <span className="flex-1 text-left">{statusLabel(s)}</span>
                          <span className={`text-xs font-bold tabular-nums ${active ? "opacity-80" : "opacity-60"}`}>{count}</span>
                        </button>
                      );
                    })}
                  </div>
                  {filterStatus && (
                    <button onClick={() => setFilterStatus("")} className="mt-2 text-xs text-muted-foreground underline">
                      Ver todos os status
                    </button>
                  )}
                </div>

                {/* ── Potência ── */}
                <div>
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Potência mínima</p>
                  <div className="flex gap-2 flex-wrap">
                    {powerTiers.map((t) => {
                      const active = filterMinPower === t.value;
                      return (
                        <button
                          key={t.value}
                          onClick={() => setFilterMinPower(active ? 0 : t.value)}
                          className={`flex flex-col items-center px-3 py-2 rounded-xl border font-medium transition-all ${
                            active ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-foreground"
                          }`}
                        >
                          <span className="text-sm font-bold">{t.label}</span>
                          {t.sub && <span className={`text-[10px] mt-0.5 ${active ? "opacity-80" : "text-muted-foreground"}`}>{t.sub}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* ── Conector ── */}
                <div>
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Tipo de conector</p>
                  <div className="flex gap-2 flex-wrap">
                    {connectors.map((c) => {
                      const active = filterConnector === c;
                      const count = connectorCounts[c] ?? 0;
                      return (
                        <button
                          key={c}
                          onClick={() => setFilterConnector(active ? "" : c)}
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-medium transition-all ${
                            active ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-foreground"
                          } ${count === 0 ? "opacity-40" : ""}`}
                        >
                          <span>{connectorIcon(c)}</span>
                          <span>{connectorLabel(c)}</span>
                          <span className={`text-xs font-bold tabular-nums ml-0.5 ${active ? "opacity-80" : "text-muted-foreground"}`}>{count}</span>
                        </button>
                      );
                    })}
                  </div>
                  {filterConnector && (
                    <button onClick={() => setFilterConnector("")} className="mt-2 text-xs text-muted-foreground underline">
                      Ver todos conectores
                    </button>
                  )}
                </div>

                {/* ── Preço ── */}
                <div>
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Tipo de cobrança</p>
                  <div className="grid grid-cols-2 gap-2">
                    {priceTypes.map((p) => {
                      const active = filterPrice === p;
                      const count = priceCounts[p] ?? 0;
                      const labels: Record<string, { label: string; icon: string }> = {
                        free:     { label: "Grátis",   icon: "🆓" },
                        per_kwh:  { label: "Por kWh",  icon: "⚡" },
                        per_hour: { label: "Por hora", icon: "⏱" },
                        paid:     { label: "Pago",     icon: "💳" },
                      };
                      const { label, icon } = labels[p] ?? { label: p, icon: "•" };
                      return (
                        <div key={p} className="space-y-1.5">
                          <button
                            onClick={() => setFilterPrice(active ? "" : p)}
                            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all ${priceChipStyle(active)} ${count === 0 ? "opacity-40" : ""}`}
                          >
                            <span className="text-base leading-none">{icon}</span>
                            <span className="flex-1 text-left">{label}</span>
                            <span className={`text-xs font-bold tabular-nums ${active ? "opacity-80" : "opacity-60"}`}>{count}</span>
                          </button>
                          {active && p !== "free" && (
                            <div className="flex gap-1.5">
                              <Input 
                                type="number" 
                                placeholder={p === "per_kwh" ? "R$/kWh" : "R$/h"}
                                className="h-8 text-[10px] rounded-lg bg-background/50"
                                autoFocus
                              />
                              <Button size="sm" className="h-8 w-8 p-0 rounded-lg shrink-0">
                                <Send className="w-3 h-3" />
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {filterPrice && (
                    <button onClick={() => setFilterPrice("")} className="mt-2 text-xs text-muted-foreground underline">
                      Ver todos os preços
                    </button>
                  )}
                </div>

                {/* ── Cidade ── */}
                <div>
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Cidade</p>
                  <div className="relative mb-3" ref={cityInputRef}>
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none z-10" />
                    <Input
                      placeholder="Buscar por cidade..."
                      value={filterCity}
                      onChange={(e) => { setFilterCity(e.target.value); setShowCitySuggestions(true); }}
                      onFocus={() => setShowCitySuggestions(true)}
                      onBlur={() => setTimeout(() => setShowCitySuggestions(false), 150)}
                      className="h-10 pl-9"
                    />
                    {filterCity && (
                      <button
                        onClick={() => setFilterCity("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground z-10"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    {showCitySuggestions && citySuggestions.length > 0 && (
                      <ul className="absolute left-0 right-0 top-full mt-1 z-50 bg-background border border-border rounded-xl shadow-lg overflow-hidden">
                        {citySuggestions.map((city) => (
                          <li key={city}>
                            <button
                              type="button"
                              onMouseDown={() => {
                                setFilterCity(city);
                                setFlyToCityName(city);
                                setShowCitySuggestions(false);
                                // Save only on explicit selection from dropdown
                                setRecentCities((prev) => {
                                  const updated = [city, ...prev.filter((c) => c !== city)].slice(0, 8);
                                  localStorage.setItem("voltcar_recent_cities", JSON.stringify(updated));
                                  return updated;
                                });
                              }}
                              className="w-full text-left px-4 py-2.5 text-sm hover:bg-muted transition-colors flex items-center gap-2"
                            >
                              <MapPin className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                              {city}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {recentCities.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-[11px] text-muted-foreground">Buscas recentes</p>
                        <button
                          onClick={() => { setRecentCities([]); localStorage.removeItem("voltcar_recent_cities"); }}
                          className="text-[11px] text-muted-foreground hover:text-destructive underline"
                        >
                          Limpar
                        </button>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        {recentCities
                          .filter((city) => !filterCity || city.toLowerCase().includes(filterCity.toLowerCase()))
                          .map((city) => (
                            <button
                              key={city}
                              onClick={() => {
                                const next = filterCity === city ? "" : city;
                                setFilterCity(next);
                                if (next) setFlyToCityName(next);
                              }}
                              className={`px-3 py-1.5 rounded-xl border text-sm font-medium transition-all ${
                                filterCity === city ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-foreground"
                              }`}
                            >
                              {city}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>

              </div>

              {/* Footer com botão aplicar — padding extra pra não ser tampado pela bottom nav */}
              <div
                className="px-4 pt-3 border-t shrink-0 bg-background"
                style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 96px)" }}
              >
                <DrawerClose asChild>
                  <Button
                    className="w-full h-11 font-semibold"
                    onClick={() => { setShowFilters(false); setSidebarOpen(true); }}
                  >
                    Ver {stations.length} posto{stations.length !== 1 ? "s" : ""}
                  </Button>
                </DrawerClose>
              </div>
            </DrawerContent>
          </Drawer>

          {/* Planejador de rota */}
          <Button
            variant="secondary" size="sm"
            className="shadow-lg gap-1.5 rounded-full bg-background/95 backdrop-blur-md border border-border/60 h-9 px-2 min-w-0"
            onClick={() => { console.log("[recarga] planner: clique botão mobile"); setShowRoutePlanner(true); }}
          >
            <Route className="w-4 h-4" />
            <span className="text-sm font-semibold whitespace-nowrap">Rota</span>
          </Button>

          {/* Localização */}
          <Button
            variant={userLat ? "default" : "secondary"} size="sm"
            className={`shadow-lg gap-1.5 rounded-full h-9 px-2 min-w-0 border ${userLat ? "bg-primary text-primary-foreground border-primary" : "bg-background/95 backdrop-blur-md border-border/60"}`}
            onClick={handleLocate}
            disabled={locating}
          >
            {locating ? <Zap className="w-4 h-4 animate-pulse" /> : <Navigation className="w-4 h-4" />}
            <span className="truncate text-xs font-semibold">
              {locating ? "Localizando…" : <><span className="max-[340px]:hidden">Perto de mim</span><span className="hidden max-[340px]:inline">Perto</span></>}
            </span>
          </Button>

          {/* Adicionar eletroposto */}
          <button
            onClick={() => navigate("/adicionar-eletroposto")}
            className="shadow-lg h-9 px-2 min-w-0 gap-1.5 bg-emerald-500 active:scale-95 text-white rounded-full flex items-center justify-center transition-all"
          >
            <Plus className="w-4 h-4" />
            <span className="truncate text-xs font-semibold">Adicionar</span>
          </button>
          </div>
        </div>

        {/* Erro de geolocalização */}
        {locateError && (
          <div className="md:hidden fixed left-2 right-2 z-[400] bg-destructive/10 backdrop-blur-md border border-destructive/20 rounded-xl px-3 py-2 flex items-center gap-2" style={{ top: "calc(env(safe-area-inset-top) + 118px)" }}>
            <AlertCircle className="w-4 h-4 text-destructive shrink-0" />
            <p className="text-xs text-destructive flex-1">{locateError}</p>
            <button onClick={() => setLocateError("")}><X className="w-3.5 h-3.5 text-destructive" /></button>
          </div>
        )}

        {/* Map — full-screen on desktop, full-screen on mobile */}
        <div className="flex-1 relative">

          {/* ── Desktop: painel flutuante top-left (estilo carregados) ── */}
          <div className="hidden md:block absolute top-4 left-4 z-[400]">

            {/* Wrapper relativo para o dropdown de autocomplete não ser cortado pelo overflow-hidden */}
            <div className="relative w-[260px]">
            {/* Card principal: busca + botão filtros */}
            <div className="bg-background/97 backdrop-blur-md rounded-2xl shadow-xl border border-border/60 overflow-hidden">
              {/* Busca por cidade */}
              <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border/40">
                <Search className="w-4 h-4 text-muted-foreground shrink-0" />
                <input
                  placeholder="Buscar por cidade..."
                  value={filterCity}
                  onChange={(e) => { setFilterCity(e.target.value); setShowCitySuggestions(true); }}
                  onFocus={() => setShowCitySuggestions(true)}
                  onBlur={() => setTimeout(() => setShowCitySuggestions(false), 150)}
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                {filterCity && (
                  <button onClick={() => setFilterCity("")} className="text-muted-foreground hover:text-foreground">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {/* Botão filtros */}
              <button
                onClick={() => setShowDesktopFilters(!showDesktopFilters)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium transition-colors ${
                  showDesktopFilters ? "bg-primary/8 text-primary" : "text-foreground hover:bg-muted/40"
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left">Filtros</span>
                {activeFilterCount > 0 && (
                  <span className="bg-primary text-primary-foreground text-[10px] font-bold h-4 w-4 flex items-center justify-center rounded-full">
                    {activeFilterCount}
                  </span>
                )}
                <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform duration-200 ${showDesktopFilters ? "rotate-180" : ""}`} />
              </button>
            </div>

            {/* Autocomplete dropdown — renderizado fora do overflow-hidden */}
            {showCitySuggestions && citySuggestions.length > 0 && (
              <ul className="absolute left-0 right-0 top-[46px] z-[600] bg-background border border-border rounded-xl shadow-xl overflow-hidden mt-1">
                {citySuggestions.map((city) => (
                  <li key={city}>
                    <button
                      type="button"
                      onMouseDown={() => {
                        setFilterCity(city);
                        setFlyToCityName(city);
                        setShowCitySuggestions(false);
                        setRecentCities((prev) => {
                          const updated = [city, ...prev.filter((c) => c !== city)].slice(0, 8);
                          localStorage.setItem("voltcar_recent_cities", JSON.stringify(updated));
                          return updated;
                        });
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-muted transition-colors flex items-center gap-2"
                    >
                      <MapPin className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                      {city}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            </div>{/* fim wrapper relative */}

            {/* Painel de filtros dropdown */}
            {showDesktopFilters && (
              <div className="mt-2 bg-background/97 backdrop-blur-md rounded-2xl shadow-xl border border-border/60 w-[460px] p-4 space-y-4">

                {/* Status */}
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Status</p>
                  <div className="flex gap-1.5 flex-wrap">
                    {statuses.map((s) => {
                      const active = filterStatus === s;
                      const { chip, dot } = statusChipStyle(s, active);
                      const count = statusCounts[s] ?? 0;
                      return (
                        <button key={s} onClick={() => setFilterStatus(active ? "" : s)}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-all ${chip} ${count === 0 ? "opacity-40" : ""}`}
                        >
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
                          {statusLabel(s)}
                          <span className={`font-bold tabular-nums ${active ? "opacity-80" : "opacity-50"}`}>{count}</span>
                        </button>
                      );
                    })}
                    {filterStatus && (
                      <button onClick={() => setFilterStatus("")} className="px-2.5 py-1.5 rounded-full text-xs text-muted-foreground border border-dashed">Todos</button>
                    )}
                  </div>
                </div>

                {/* Potência */}
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Potência mínima</p>
                  <div className="flex gap-1.5 flex-wrap">
                    {powerTiers.map((t) => {
                      const active = filterMinPower === t.value;
                      return (
                        <button key={t.value} onClick={() => setFilterMinPower(active ? 0 : t.value)}
                          className={`flex flex-col items-center px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                            active ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-foreground hover:border-foreground/30"
                          }`}
                        >
                          <span className="font-bold">{t.label}</span>
                          {t.sub && <span className={`text-[9px] ${active ? "opacity-80" : "text-muted-foreground"}`}>{t.sub}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Conector */}
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Conector</p>
                  <div className="flex gap-1.5 flex-wrap">
                    {connectors.map((c) => {
                      const active = filterConnector === c;
                      const count = connectorCounts[c] ?? 0;
                      return (
                        <button key={c} onClick={() => setFilterConnector(active ? "" : c)}
                          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-all ${
                            active ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:border-foreground/30"
                          } ${count === 0 ? "opacity-40" : ""}`}
                        >
                          <span>{connectorIcon(c)}</span>
                          {connectorLabel(c)}
                          <span className={`font-bold tabular-nums ${active ? "opacity-80" : "opacity-50"}`}>{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Preço */}
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Cobrança</p>
                  <div className="flex gap-1.5 flex-wrap">
                    {priceTypes.map((p) => {
                      const active = filterPrice === p;
                      const count = priceCounts[p] ?? 0;
                      const priceLabels: Record<string, { label: string; icon: string }> = {
                        free: { label: "Grátis", icon: "🆓" }, per_kwh: { label: "Por kWh", icon: "⚡" },
                        per_hour: { label: "Por hora", icon: "⏱" }, paid: { label: "Pago", icon: "💳" },
                      };
                      const { label, icon } = priceLabels[p] ?? { label: p, icon: "•" };
                      return (
                        <button key={p} onClick={() => setFilterPrice(active ? "" : p)}
                          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-all ${priceChipStyle(active)} ${count === 0 ? "opacity-40" : ""}`}
                        >
                          <span>{icon}</span>
                          {label}
                          <span className={`font-bold tabular-nums ${active ? "opacity-80" : "opacity-50"}`}>{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Footer */}
                {activeFilterCount > 0 && (
                  <div className="pt-1 border-t border-border/40 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{stations.length} posto{stations.length !== 1 ? "s" : ""} encontrado{stations.length !== 1 ? "s" : ""}</span>
                    <button
                      onClick={() => { setFilterStatus(""); setFilterConnector(""); setFilterPrice(""); setFilterMinPower(0); setFilterCity(""); }}
                      className="text-xs text-destructive font-semibold border border-destructive/30 px-2.5 py-1 rounded-lg"
                    >
                      Limpar {activeFilterCount} filtro{activeFilterCount > 1 ? "s" : ""}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Desktop: controles top-right ── */}
          <div className="hidden md:flex absolute top-4 right-4 z-[400] gap-2">
            {/* Lista de postos */}
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetTrigger asChild>
                <Button variant="secondary" size="sm" className="shadow-lg gap-2 bg-background/97 backdrop-blur-md h-10 px-4 rounded-xl border border-border/50">
                  <List className="w-4 h-4" />
                  <span className="font-semibold">{loading ? "…" : stations.length} postos</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[380px] p-0 flex flex-col">
                <div className="p-4 border-b shrink-0">
                  <h2 className="font-bold fluid-lg">Pontos de Recarga</h2>
                  <p className="text-muted-foreground text-sm">{stations.length} encontrado{stations.length !== 1 ? "s" : ""}</p>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {pagedStations.map((s) => (
                    <StationCard key={s.id} station={s} userLat={userLat} userLng={userLng} onClick={() => { setSelectedStation(s); setSidebarOpen(false); }} />
                  ))}
                  {hasMoreStations && (
                    <button
                      onClick={() => setListPage((p) => p + 1)}
                      className="w-full py-2.5 text-sm text-primary font-medium border border-primary/30 rounded-xl hover:bg-primary/5 transition-colors"
                    >
                      Carregar mais ({sortedStations.length - pagedStations.length} restantes)
                    </button>
                  )}
                </div>
              </SheetContent>
            </Sheet>
            {/* Planejador */}
            <Button variant="secondary" size="sm"
              className="shadow-lg gap-2 bg-background/97 backdrop-blur-md h-10 px-4 rounded-xl border border-border/50"
              onClick={() => { console.log("[recarga] planner: clique botão desktop"); setShowRoutePlanner(true); }}
            >
              <Route className="w-4 h-4" />
              <span className="font-medium text-sm">Planejar Rota</span>
            </Button>
            {/* Localização */}
            <Button
              variant={userLat ? "default" : "secondary"} size="sm"
              className={`shadow-lg h-10 w-10 p-0 rounded-xl border border-border/50 ${userLat ? "bg-primary" : "bg-background/97 backdrop-blur-md"}`}
              onClick={handleLocate} disabled={locating}
              title={locating ? "Aguardando permissão…" : "Minha localização"}
            >
              {locating ? <Zap className="w-4 h-4 animate-pulse" /> : <Navigation className="w-4 h-4" />}
            </Button>
          </div>

          {/* Erro de geolocalização desktop */}
          {locateError && (
            <div className="hidden md:flex absolute top-20 right-4 z-[400] bg-destructive/10 border border-destructive/20 rounded-xl px-3 py-2 items-center gap-2 max-w-xs">
              <AlertCircle className="w-4 h-4 text-destructive shrink-0" />
              <p className="text-xs text-destructive flex-1">{locateError}</p>
              <button onClick={() => setLocateError("")}><X className="w-3.5 h-3.5 text-destructive" /></button>
            </div>
          )}
          <MapErrorBoundary>
            <GoogleMapView
              stations={mapMarkerData}
              userLat={userLat ?? undefined}
              userLng={userLng ?? undefined}
              routeOriginLat={routeOriginLat ?? undefined}
              routeOriginLng={routeOriginLng ?? undefined}
              routeDestLat={routeDestLat ?? undefined}
              routeDestLng={routeDestLng ?? undefined}
              routeLine={routeLine}
              locateVersion={visibilityVersion}
              visibilityVersion={visibilityVersion}
              flyToCityPoints={flyToCityPoints}
              onBoundsChange={handleBoundsChange}
              onStationClick={(id) => {
                const st = stations.find((s) => s.id === id);
                if (st) setSelectedStation(st);
              }}
            />
          </MapErrorBoundary>

          {/* Desktop: locate button */}
          <button
            className="hidden md:flex absolute top-4 right-4 z-[400] w-10 h-10 bg-background/95 backdrop-blur rounded-lg shadow-lg border border-border items-center justify-center hover:bg-muted transition-colors disabled:opacity-60"
            onClick={handleLocate}
            disabled={locating}
            title={locating ? "Aguardando permissão…" : "Minha localização"}
          >
            <Navigation className={`w-4 h-4 text-primary ${locating ? "animate-pulse" : ""}`} />
          </button>

          {/* Desktop: add station button */}
          <button
            className="hidden md:flex absolute bottom-4 right-4 z-[400] gap-2 px-4 h-10 bg-primary text-primary-foreground rounded-lg shadow-lg items-center justify-center hover:bg-primary/90 transition-colors font-medium text-sm"
            onClick={() => navigate("/adicionar-eletroposto")}
          >
            <Plus className="w-4 h-4" />
            Adicionar ponto
          </button>
        </div>

        {/* Route Planner Drawer */}
        <Drawer open={showRoutePlanner} onOpenChange={setShowRoutePlanner} repositionInputs={false}>
          <DrawerContent data-vc-trip-planner overlayClassName="z-[1100]" className="z-[1101] max-w-lg mx-auto h-[85vh] max-h-[85vh] flex flex-col">
            <DrawerHeader className="pb-2 shrink-0">
              <DrawerTitle className="flex items-center gap-2">
                <Route className="w-5 h-5 text-primary" /> Planejador de Viagem
              </DrawerTitle>
            </DrawerHeader>
            <div data-vc-scroll data-vaul-no-drag style={{ paddingBottom: "calc(env(safe-area-inset-bottom,0px) + 1.5rem + var(--kb-inset, 0px))" }} className="px-4 md:pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 overflow-y-auto flex-1 min-h-0">

              {/* Vehicle selector (optional — to auto-fill range) */}
              {user && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                      <Car className="w-3.5 h-3.5" /> Veículo da garagem{vehicles && vehicles.length > 1 ? <span className="text-muted-foreground/60">({vehicles.length} na garagem)</span> : <span className="text-muted-foreground/60">(opcional)</span>}
                    </label>
                    {vehicles && vehicles.length > 0 && !showAddVehicle && (
                      <Button variant="ghost" size="sm" type="button" data-vaul-no-drag onClick={() => setShowAddVehicle(true)} className="min-h-11 text-primary touch-manipulation">
                        <Plus /> Adicionar
                      </Button>
                    )}
                  </div>

                  {showAddVehicle ? (
                    <div className="bg-muted/50 border border-border rounded-xl p-3 space-y-2.5">
                      <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <Car className="w-3.5 h-3.5 text-primary" /> Adicionar veículo à garagem
                      </p>
                      <select className="w-full h-9 rounded-lg border border-input bg-background px-3 text-sm" value={avBrandId ?? ""} onChange={(e) => { setAvBrandId(e.target.value ? Number(e.target.value) : null); setAvModelId(null); setAvVersionId(null); }}>
                        <option value="">Marca do veículo</option>
                        {avBrands?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                      </select>
                      {avBrandId && (
                        <select className="w-full h-9 rounded-lg border border-input bg-background px-3 text-sm" value={avModelId ?? ""} onChange={(e) => { setAvModelId(e.target.value ? Number(e.target.value) : null); setAvVersionId(null); }}>
                          <option value="">Modelo</option>
                          {avModels?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                      )}
                      {avModelId && (
                        <select className="w-full h-9 rounded-lg border border-input bg-background px-3 text-sm" value={avVersionId ?? ""} onChange={(e) => setAvVersionId(e.target.value ? Number(e.target.value) : null)}>
                          <option value="">Versão/Ano</option>
                          {avVersions?.map((v) => <option key={v.id} value={v.id}>{v.year} · {v.name}{v.rangeKm ? ` · ${v.rangeKm} km` : ""}</option>)}
                        </select>
                      )}
                      {avVersionId && (
                        <input className="w-full h-9 rounded-lg border border-input bg-background px-3 text-sm" placeholder="Apelido (ex: Meu BYD)" value={avNickname} onChange={(e) => setAvNickname(e.target.value)} />
                      )}
                      <div className="flex gap-2 pt-1">
                        <Button size="sm" variant="outline" className="flex-1" onClick={() => { setShowAddVehicle(false); setAvBrandId(null); setAvModelId(null); setAvVersionId(null); setAvNickname(""); }}>Cancelar</Button>
                        <Button size="sm" className="flex-1" disabled={!avVersionId || addVehicle.isPending}
                          onClick={async () => {
                            if (!avVersionId) return;
                            try {
                              const result = await addVehicle.mutateAsync({ versionId: avVersionId, nickname: avNickname || undefined });
                              const savedVersion = avVersions?.find((v) => v.id === avVersionId);
                              if (savedVersion?.rangeKm) { setManualRange(savedVersion.rangeKm); setRangeText(String(savedVersion.rangeKm)); }
                              if (savedVersion?.batteryKwh) { setBatteryKwh(savedVersion.batteryKwh); setBatteryText(String(savedVersion.batteryKwh)); }
                              setSelectedVehicleId(String(result.id));
                              setShowAddVehicle(false);
                              setAvBrandId(null); setAvModelId(null); setAvVersionId(null); setAvNickname("");
                            } catch { /* ignore */ }
                          }}
                        >{addVehicle.isPending ? "Salvando..." : "Salvar"}</Button>
                      </div>
                    </div>
                  ) : vehicles && vehicles.length > 0 ? (
                    <VehiclePicker value={selectedVehicleId}
                      options={vehicles.map((v) => ({ id: String(v.vehicle.id), name: v.vehicle.nickname || `${v.brand?.name ?? v.vehicle.brandText ?? ""} ${v.model?.name ?? v.vehicle.modelText ?? ""}`.trim(), rangeKm: v.version?.rangeKm ?? null }))}
                      onChange={(id) => {
                        const v = vehicles.find((item) => String(item.vehicle.id) === id);
                        if (!v) return;
                        setSelectedVehicleId(id);
                        const name = v.vehicle.nickname || `${v.brand?.name ?? v.vehicle.brandText ?? ""} ${v.model?.name ?? v.vehicle.modelText ?? ""}`.trim();
                        let filled = false;
                        if (v.version?.rangeKm) { setManualRange(v.version.rangeKm); setRangeText(String(v.version.rangeKm)); filled = true; }
                        if (v.version?.batteryKwh) { setBatteryKwh(v.version.batteryKwh); setBatteryText(String(v.version.batteryKwh)); filled = true; }
                        setVehicleDataSource(filled ? `Preenchido pelo veículo ${name}` : `${name} não tem autonomia/capacidade cadastradas — confira em Ajustes do veículo.`);
                      }} />
                  ) : (
                    <div className="bg-muted/50 border border-border rounded-xl p-3 space-y-2">
                      <p className="text-xs text-muted-foreground">Nenhum veículo cadastrado. Adicione para preencher a autonomia automaticamente.</p>
                      <Button size="sm" className="w-full" onClick={() => setShowAddVehicle(true)}>
                        <Plus className="w-3.5 h-3.5 mr-1.5" /> Adicionar veículo
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Origin / Destination */}
              <div className="space-y-2">
                <LocationCombobox
                  label="Origem"
                  placeholder="Ex: Av. Paulista, São Paulo"
                  value={originSel}
                  userLat={userLat}
                  userLng={userLng}
                  allowMyLocation
                  onChange={(v, text) => { setOriginSel(v); setRouteOrigin(text); }}
                />
                {waypoints.map((w, i) => (
                  <div key={w.id} className="rounded-xl border border-dashed border-input p-2">
                    <div className="flex items-end gap-1.5">
                      <div className="flex-1 min-w-0">
                        <LocationCombobox
                          label={`Parada ${i + 1}`}
                          placeholder="Ex: Restaurante, cidade no caminho"
                          value={w.sel}
                          userLat={userLat}
                          userLng={userLng}
                          onChange={(v, text) => setWaypoints((list) => list.map((x) => (x.id === w.id ? { ...x, sel: v, text } : x)))}
                        />
                      </div>
                      <div className="flex flex-col">
                        <button type="button" aria-label={`Subir parada ${i + 1}`} disabled={i === 0}
                          onClick={() => setWaypoints((l) => { const n = [...l]; [n[i - 1], n[i]] = [n[i]!, n[i - 1]!]; return n; })}
                          className="h-6 w-9 flex items-center justify-center rounded text-muted-foreground disabled:opacity-30"><ChevronUp className="w-4 h-4" /></button>
                        <button type="button" aria-label={`Descer parada ${i + 1}`} disabled={i === waypoints.length - 1}
                          onClick={() => setWaypoints((l) => { const n = [...l]; [n[i + 1], n[i]] = [n[i]!, n[i + 1]!]; return n; })}
                          className="h-6 w-9 flex items-center justify-center rounded text-muted-foreground disabled:opacity-30"><ChevronDown className="w-4 h-4" /></button>
                      </div>
                      <button type="button" aria-label={`Remover parada ${i + 1}`}
                        onClick={() => setWaypoints((l) => l.filter((x) => x.id !== w.id))}
                        className="h-11 w-11 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive"><X className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
                <div className="flex items-center justify-between">
                  <button type="button" disabled={waypoints.length >= 5}
                    onClick={() => setWaypoints((l) => [...l, { id: crypto.randomUUID(), sel: null, text: "" }])}
                    className="min-h-11 inline-flex items-center gap-1.5 text-sm font-semibold text-primary disabled:opacity-40">
                    <Plus className="w-4 h-4" /> Adicionar parada
                  </button>
                  {waypoints.length >= 5 && <span className="text-[10px] text-muted-foreground">Máximo de 5 paradas</span>}
                  {waypoints.length === 0 && <ArrowDown className="w-4 h-4 text-muted-foreground" />}
                </div>
                <LocationCombobox
                  label="Destino"
                  placeholder="Ex: Shopping Iguatemi, Campinas"
                  value={destSel}
                  userLat={userLat}
                  userLng={userLng}
                  onChange={(v, text) => { setDestSel(v); setRouteDest(text); }}
                />
              </div>

              {/* Bateria: o essencial à vista, ajustes técnicos recolhidos */}
              <div className="rounded-xl border border-border bg-card p-3 space-y-3">
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Bateria agora</p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[20, 40, 60, 80, 100].map((v) => (
                      <button key={v} type="button" aria-pressed={saidaPct === v}
                        onClick={() => { setSaidaPct(v); if (chegadaPct > v - 5) setChegadaPct(Math.max(5, v - 5)); }}
                        className={`min-h-11 rounded-full border text-xs font-semibold ${saidaPct === v ? "bg-primary text-primary-foreground border-primary" : "bg-background border-input"}`}>{v}%</button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Quero chegar com</p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[10, 15, 20, 30, 50].map((v) => (
                      <button key={v} type="button" aria-pressed={chegadaPct === v} disabled={v > saidaPct - 5}
                        onClick={() => setChegadaPct(v)}
                        className={`min-h-11 rounded-full border text-xs font-semibold disabled:opacity-40 ${chegadaPct === v ? "bg-primary text-primary-foreground border-primary" : "bg-background border-input"}`}>{v}%</button>
                    ))}
                  </div>
                </div>

                {/* Usable range indicator */}
                <div className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-2">
                  <Zap className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span className="text-xs text-muted-foreground">Alcance útil desta viagem</span>
                  <span className="text-xs font-bold text-primary ml-auto">
                    {Math.round(safeRange * (saidaPct - chegadaPct) / 100)} km
                  </span>
                </div>

                {vehicleDataSource && (
                  <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                    <Car className="w-3 h-3 shrink-0" /> {vehicleDataSource}
                  </p>
                )}
              
                <details className="group border-t border-border pt-2">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-foreground">
                    <span className="flex items-center gap-1.5"><BatteryCharging className="w-4 h-4 text-primary" /> Ajustes do veículo</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">{DRIVING_STYLES.find((st) => st.id === drivingStyle)?.label} · {safeRange} km <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" /></span>
                  </summary>
                  <div className="space-y-3 pt-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-muted-foreground block mb-1">Autonomia total (km)</label>
                    <input
                      type="text" inputMode="numeric"
                      className="w-full h-9 rounded-lg border border-input bg-background px-3 text-sm font-medium"
                      value={rangeText}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
                        setRangeText(raw);
                        const n = Number(raw);
                        if (n > 0) setManualRange(n);
                      }}
                      onBlur={() => {
                        const n = Number(rangeText);
                        const v = !Number.isFinite(n) || n < 50 ? 50 : n > 1500 ? 1500 : n;
                        setManualRange(v); setRangeText(String(v));
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground block mb-1">Capacidade (kWh)</label>
                    <input
                      type="text" inputMode="decimal"
                      className="w-full h-9 rounded-lg border border-input bg-background px-3 text-sm font-medium"
                      value={batteryText}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d.,]/g, "").slice(0, 6);
                        setBatteryText(raw);
                        const n = Number(raw.replace(",", "."));
                        if (n > 0) setBatteryKwh(n);
                      }}
                      onBlur={() => {
                        const n = Number(batteryText.replace(",", "."));
                        const v = !Number.isFinite(n) || n < 5 ? 5 : n > 300 ? 300 : n;
                        setBatteryKwh(v); setBatteryText(String(v));
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-muted-foreground block mb-1">Preço da recarga (R$/kWh)</label>
                    <input
                      type="text" inputMode="decimal"
                      className="w-full h-9 rounded-lg border border-input bg-background px-3 text-sm font-medium"
                      value={priceText}
                      onChange={(e) => setPriceText(e.target.value.replace(/[^\d.,]/g, "").slice(0, 6))}
                      placeholder="2,00"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] text-muted-foreground">Recarregar até</label>
                      <span className="text-xs font-bold text-primary">{chargeToPct}%</span>
                    </div>
                    <Slider value={[chargeToPct]} onValueChange={(v) => setChargeToPct(Math.max(chegadaPct + 20, v[0]!))} min={50} max={100} step={5} />
                  </div>
                </div>


                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Como você dirige</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Como você dirige">
                    {DRIVING_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        role="radio"
                        aria-checked={drivingStyle === st.id}
                        onClick={() => setDrivingStyle(st.id)}
                        className={`min-h-11 rounded-full border px-2 text-xs font-semibold transition ${drivingStyle === st.id ? "bg-primary text-primary-foreground border-primary" : "bg-background border-input text-foreground"}`}
                      >
                        {st.label} · {st.speedKmh}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
                    <Zap className="w-3 h-3 shrink-0" />
                    {styleKmPerKwh > 0
                      ? `≈ ${styleKmPerKwh.toFixed(1).replace(".", ",")} km por kWh · autonomia segura de ${safeRange} km · margem de ${Math.round(SAFETY_MARGIN * 100)}%`
                      : "Informe autonomia e capacidade para estimar."}
                  </p>
                  <p className="text-[10px] text-muted-foreground/80 mt-0.5">Estimativa: velocidades maiores aumentam o consumo. Clima, relevo e carga também influenciam.</p>
                </div>

                  </div>
                </details>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <Button
                  className="flex-1"
                  disabled={routeLoading || !routeOrigin.trim() || !routeDest.trim() || safeRange <= 0}
                  onClick={async () => {
                    const incomplete = waypoints.findIndex((w) => !w.sel);
                    if (incomplete >= 0) {
                      setRouteError(`Escolha a parada ${incomplete + 1} na lista de sugestões ou remova-a.`);
                      return;
                    }
                    setRouteLoading(true);
                    const request = ++routeRequestRef.current;
                    setRouteWaypoints([]);
                    setRouteError("");
                    setRouteStops([]);
                    setRouteSuggestions([]);
                    setSelectedStopIds([]);
                    setRouteConfirmed(false);
                    setRouteBase(null);
                    setRouteLine([]);
                    setRouteReport(null);
                    setRouteSaved(false);
                    try {
                      const planned = await planRouteFn({
                        data: {
                          origin: originSel ? originSel.label : routeOrigin,
                          dest: destSel ? destSel.label : routeDest,
                          ...(originSel ? { originLat: originSel.lat, originLng: originSel.lng } : {}),
                          ...(destSel ? { destLat: destSel.lat, destLng: destSel.lng } : {}),
                          ...(waypoints.length ? { waypoints: waypoints.flatMap((w) => w.sel ? [{ lat: w.sel.lat, lng: w.sel.lng, label: w.sel.label }] : []) } : {}),
                        },
                      });
                      if (request !== routeRequestRef.current) return;
                      setRouteOriginLat(planned.origin.lat); setRouteOriginLng(planned.origin.lng);
                      setRouteDestLat(planned.dest.lat); setRouteDestLng(planned.dest.lng);
                      setRouteLine(planned.polyline);
                      // Km de cada parada do usuário ao longo do traçado (para ordenar com as recargas)
                      {
                        const cum: number[] = [0];
                        for (let i = 1; i < planned.polyline.length; i++) {
                          const a = planned.polyline[i - 1]!, b = planned.polyline[i]!;
                          cum.push(cum[i - 1]! + haversine(a[0], a[1], b[0], b[1]));
                        }
                        let fromIdx = 0;
                        setRouteWaypoints(waypoints.map((w) => {
                          let best = Infinity, bestIdx = fromIdx;
                          for (let i = fromIdx; i < planned.polyline.length; i++) {
                            const p = planned.polyline[i]!;
                            const d = haversine(p[0], p[1], w.sel!.lat, w.sel!.lng);
                            if (d < best) { best = d; bestIdx = i; }
                          }
                          fromIdx = bestIdx;
                          return { lat: w.sel!.lat, lng: w.sel!.lng, label: w.sel!.label, routeKm: cum[bestIdx] ?? 0 };
                        }));
                      }

                      const { stops, unreachable } = findStopsOnPolyline(planned.polyline, stations, {
                        rangeKm: safeRange,
                        startPct: saidaPct,
                        arrivalPct: chegadaPct,
                        chargeToPct,
                        batteryKwh,
                        maxDetourKm: 15,
                      });
                      setRouteSuggestions(stops);
                      setRouteBase(planned);
                      updateChosenRoute(planned, [], true);
                      if (unreachable) {
                        setRouteError("Não há eletropostos cadastrados suficientes nesta rota para a autonomia informada. Aumente a carga de saída, reduza a carga mínima de chegada ou escolha outro trajeto.");
                      }
                      setVisibilityVersion((v) => v + 1);
                      // Desce suavemente até o relatório depois que ele aparece
                      setTimeout(() => reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
                    } catch (e: any) {
                      if (request !== routeRequestRef.current) return;
                      console.error("[recarga] planner: erro ao calcular rota", e);
                      setRouteError(e?.message || "Erro ao calcular rota.");
                    } finally {
                      setRouteLoading(false);
                    }
                  }}
                >
                  {routeLoading ? "Calculando..." : "Calcular rota"}
                </Button>
                <DrawerClose asChild>
                  <Button variant="outline">Fechar</Button>
                </DrawerClose>
              </div>

              {routeError && <p role="alert" className="text-xs text-destructive bg-destructive/10 rounded-lg p-2.5">{routeError}</p>}

              {/* Relatório completo da viagem */}
              {routeReport && (
                <div ref={reportRef} className="space-y-3 scroll-mt-2">
                  <div className="bg-card border border-border rounded-xl p-3 space-y-2">
                    <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Route className="w-3.5 h-3.5 text-primary" /> {routeConfirmed ? "Relatório da viagem" : "Prévia do trajeto"}
                    </p>
                    <p className="text-[10px] text-muted-foreground leading-snug">
                      {routeReport.origin.label} → {routeReport.dest.label}
                    </p>
                    <div className="grid grid-cols-2 gap-2" aria-label="Bateria da viagem">
                      <div className="rounded-xl border border-border bg-muted/40 px-3 py-2">
                        <p className="text-[10px] text-muted-foreground">Bateria na saída</p>
                        <p className="text-lg font-bold text-foreground">{saidaPct}%</p>
                      </div>
                      <div className={`rounded-xl border px-3 py-2 ${routeReport.arrivalPct < chegadaPct ? "border-destructive/40 bg-destructive/10" : "border-primary/30 bg-primary/10"}`}>
                        <p className="text-[10px] text-muted-foreground">Chegada</p>
                        <p className={`text-lg font-bold ${routeReport.arrivalPct < chegadaPct ? "text-destructive" : "text-primary"}`}>{routeReport.arrivalPct < 0 ? <span className="text-sm">Escolha recargas</span> : `${routeReport.arrivalPct}%`}</p>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">Reserva mínima {chegadaPct}% · valores estimados</p>
                    <dl className="grid grid-cols-3 divide-x divide-border rounded-xl bg-muted/50 py-2 text-center">
                      <div className="px-1"><dt className="text-[10px] text-muted-foreground">Distância</dt><dd className="text-sm font-bold">{routeReport.distanceKm.toFixed(0)} km</dd></div>
                      <div className="px-1"><dt className="text-[10px] text-muted-foreground">Dirigindo</dt><dd className="text-sm font-bold">{Math.floor(routeReport.durationMin / 60)}h{String(Math.round(routeReport.durationMin % 60)).padStart(2, "0")}</dd></div>
                      <div className="px-1"><dt className="text-[10px] text-muted-foreground">Recargas</dt><dd className="text-sm font-bold">{Math.round(routeReport.chargingMin)} min</dd></div>
                    </dl>
                    <p className="flex justify-between gap-2 text-xs text-muted-foreground">
                      <span>Energia {routeReport.energyKwh.toFixed(1)} kWh</span>
                      <span>{routeReport.pricePerKwh > 0 ? `Recarga ${formatBRL(routeReport.energyCost)}` : "Informe o R$/kWh nos ajustes"}</span>
                    </p>

                    {/* Pedágios */}
                    <details className="border-t border-border pt-2">
                      <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground min-h-9 flex items-center">Pedágios e detalhes</summary>
                      {routeReport.tolls.length > 0 ? (
                        <>
                          <div className="flex items-center justify-between">
                            <p className="text-[11px] font-semibold">Pedágios ({routeReport.tolls.length})</p>
                            <p className="text-[11px] font-bold">{routeReport.tollTotal !== null ? formatBRL(routeReport.tollTotal) : "tarifa não cadastrada"}</p>
                          </div>
                          <ul className="mt-1 space-y-0.5">
                            {routeReport.tolls.map((t) => (
                              <li key={t.id} className="text-[10px] text-muted-foreground flex justify-between gap-2">
                                <span className="truncate">{t.name}{t.highway ? ` · ${t.highway}` : ""}</span>
                                <span className="shrink-0">{t.fareCar !== null ? formatBRL(t.fareCar) : "—"}</span>
                              </li>
                            ))}
                          </ul>
                          {routeReport.tollMissingFare > 0 && (
                            <p className="text-[10px] text-muted-foreground mt-1">
                              {routeReport.tollMissingFare} praça(s) sem tarifa cadastrada — o total não inclui esses valores.
                            </p>
                          )}
                        </>
                      ) : routeReport.tollEstimate !== null ? (
                        <>
                          <div className="flex items-center justify-between">
                            <p className="text-[11px] font-semibold">Pedágio do trajeto</p>
                            <p className="text-[11px] font-bold">{formatBRL(routeReport.tollEstimate)}</p>
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-1">
                            Tarifa de automóvel informada pelo Google Maps a partir dos dados das concessionárias. Confira no guichê em caso de reajuste recente.
                          </p>
                        </>
                      ) : (
                        <p className="text-[10px] text-muted-foreground">
                          Nenhuma praça de pedágio neste trajeto.
                        </p>
                      )}
                    </details>

                    {routeReport.pricePerKwh > 0 && (routeReport.tollTotal ?? routeReport.tollEstimate) !== null && (
                      <div className="flex items-center justify-between bg-primary/10 rounded-lg px-2.5 py-2">
                        <span className="text-xs font-semibold">Custo total da viagem</span>
                        <span className="text-sm font-bold text-primary">{formatBRL(routeReport.energyCost + (routeReport.tollTotal ?? routeReport.tollEstimate ?? 0))}</span>
                      </div>
                    )}
                  </div>

                  {tripPlan && (routeStops.length > 0 || routeConfirmed) && (
                    <TripTimeline plan={tripPlan} originLabel={routeReport.origin.label} startPct={saidaPct} />
                  )}

                  {/* Paradas */}
                  {routeSuggestions.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-foreground">
                        Sugestões de recarga
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-muted-foreground">{selectedStopIds.length} de {routeSuggestions.length} selecionados · disponibilidade não confirmada</p>
                        {(
                          <Button variant="outline" size="sm" data-vaul-no-drag disabled={routeLoading || !routeBase} onClick={() => {
                            if (!routeBase) return;
                            const r = suggestStops({ totalKm: routeBase.distanceKm, startPct: saidaPct, reservePct: chegadaPct, chargeToPct, kmPerPct: safeRange / 100,
                              candidates: routeSuggestions.map((x) => ({ id: x.station.id, km: x.routeKm, powerKw: x.station.powerKw ?? null, detourKm: x.detourKm, compatible: true })) });
                            setSelectedStopIds(r.ids);
                            setRecommendedIds(r.ids);
                            updateChosenRoute(routeBase, selectedSuggestions(routeSuggestions, r.ids), false);
                            setRouteError(r.ok ? "" : "Não há postos suficientes no trajeto para manter a reserva. Revise a carga de saída ou o destino.");
                          }}>Sugerir recargas</Button>
                        )}
                      </div>
                      {[...routeSuggestions].sort((a, b) => a.routeKm - b.routeKm).map((s) => {
                        const order = routeStops.slice().sort((a, b) => a.routeKm - b.routeKm).findIndex((x) => x.station.id === s.station.id);
                        const estArrival = estimateArrivalAt(s.routeKm, saidaPct, safeRange / 100, routeStops.filter((x) => x.station.id !== s.station.id));
                        const recommended = recommendedIds.includes(s.station.id);
                        const active = selectedStopIds.includes(s.station.id);
                        const stop = routeStops.find((item) => item.station.id === s.station.id);
                        return (
                          <Button key={s.station.id} variant="outline" type="button" aria-pressed={active}
                            aria-label={`${active ? "Remover" : "Selecionar"} recarga em ${s.station.name}`}
                            data-vaul-no-drag disabled={routeLoading}
                            className={`h-auto min-h-16 w-full items-start justify-start whitespace-normal px-3 py-3 text-left ${active ? "border-primary bg-primary/10" : "bg-background"}`}
                            onClick={() => {
                              if (!routeBase) return;
                              const ids = active ? selectedStopIds.filter((id) => id !== s.station.id) : [...selectedStopIds, s.station.id];
                              setSelectedStopIds(ids);
                              setRouteError("");
                              updateChosenRoute(routeBase, selectedSuggestions(routeSuggestions, ids), false);
                              setRouteLine(routeBase.polyline);
                            }}>
                            {active && order >= 0
                              ? <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{order + 1}</span>
                              : <Plus className="mt-0.5 text-muted-foreground" />}
                            <span className="min-w-0 flex-1 space-y-1">
                              {active && order >= 0 && <span className="block text-[11px] font-bold uppercase tracking-wide text-primary">{order + 1}ª recarga</span>}
                              <span className="block break-words font-semibold">{s.station.name}</span>
                              {recommended && <span className="inline-block rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">Recomendado</span>}
                              <span className="block text-xs font-normal text-muted-foreground">{s.station.city} · {s.station.powerKw ? `${s.station.powerKw} kW` : "Potência não informada"} · {connectorLabel(s.station.connectorType)}</span>
                              <span className="block text-xs font-normal text-muted-foreground">km {Math.round(stop?.routeKm ?? s.routeKm)} · {routeConfirmed && active ? "Selecionado no trajeto" : `A ${s.detourKm.toFixed(1)} km do traçado`}</span>
                              {(() => {
                                const arrive = active && stop ? stop.arrivalPct : estArrival;
                                const low = arrive < chegadaPct;
                                return <span className={`block text-xs font-semibold ${low ? "text-destructive" : "text-foreground"}`}>{arrive < 0 ? "Sem autonomia até aqui" : `Chega com ~${arrive}%`} · recarregar até {chargeToPct}%</span>;
                              })()}
                            </span>
                          </Button>
                        );
                      })}
                      {!routeConfirmed && (
                        <Button className="min-h-11 w-full whitespace-normal" disabled={routeLoading}
                          onClick={async () => {
                            if (!routeBase) return;
                            const chosen = selectedSuggestions(routeSuggestions, selectedStopIds);
                            const intermediates = [
                              ...chosen.map((s) => ({ lat: s.station.lat, lng: s.station.lng, label: s.station.name, routeKm: s.routeKm })),
                              ...routeWaypoints,
                            ].sort((a, b) => a.routeKm - b.routeKm);
                            if (intermediates.length > 5) { setRouteError("Este trajeto aceita até 5 paradas no total, incluindo recargas. Remova uma parada para continuar."); return; }
                            setRouteLoading(true);
                            const request = ++routeRequestRef.current;
                            setRouteError("");
                            try {
                              const planned = await planRouteFn({ data: {
                                origin: routeBase.origin.label, dest: routeBase.dest.label,
                                originLat: routeBase.origin.lat, originLng: routeBase.origin.lng,
                                destLat: routeBase.dest.lat, destLng: routeBase.dest.lng,
                                waypoints: intermediates.map(({ lat, lng, label }) => ({ lat, lng, label })),
                              } });
                              if (request !== routeRequestRef.current) return;
                              const safe = updateChosenRoute(planned, chosen, true);
                              setRouteLine(planned.polyline);
                              if (!safe) setRouteError("Atenção: com essas paradas a bateria fica abaixo da reserva em algum trecho. Você pode seguir, mas revise se possível.");
                              setTimeout(() => reportRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 120);
                            } catch (e: unknown) {
                              if (request !== routeRequestRef.current) return;
                              setRouteConfirmed(false);
                              setRouteError(e instanceof Error ? e.message : "Não foi possível confirmar o trajeto. Tente novamente.");
                            } finally { setRouteLoading(false); }
                          }}>
                          <CheckCircle /> {routeLoading ? "Confirmando trajeto…" : "Confirmar recargas e traçar rota"}
                        </Button>
                      )}
                    </div>
                  )}

                  {routeReport.unreachable && <p role="status" className="text-xs text-destructive">Recargas pendentes: a estimativa atual não mantém a reserva de bateria em todos os trechos.</p>}

                  {routeStops.length === 0 && !routeReport.unreachable && (
                    <p className="text-xs font-semibold text-primary bg-primary/10 rounded-xl p-2.5">
                      Sem paradas necessárias — você chega ao destino com {routeReport.arrivalPct}% de bateria.
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      disabled={routeSaved || !canContinueTrip(routeConfirmed, routeLoading)}
                      onClick={async () => {
                        if (!canContinueTrip(routeConfirmed, routeLoading)) return;
                        try {
                          await saveRouteFn({ data: {
                            name: `${routeOrigin} → ${routeDest}`,
                            originLabel: routeReport.origin.label,
                            originLat: routeReport.origin.lat,
                            originLng: routeReport.origin.lng,
                            destLabel: routeReport.dest.label,
                            destLat: routeReport.dest.lat,
                            destLng: routeReport.dest.lng,
                            distanceKm: routeReport.distanceKm,
                            durationMin: routeReport.durationMin,
                            stops: routeStops.map((s) => ({ id: String(s.station.id), name: s.station.name, city: s.station.city ?? null, lat: s.station.lat, lng: s.station.lng })),
                            energyKwh: routeReport.energyKwh,
                            energyCost: routeReport.pricePerKwh > 0 ? routeReport.energyCost : null,
                            tollCost: routeReport.tollTotal ?? routeReport.tollEstimate,
                            isFavorite: true,
                            params: { rangeKm: manualRange, batteryKwh, saidaPct, chegadaPct, chargeToPct, pricePerKwh: routeReport.pricePerKwh },
                          } });
                          setRouteSaved(true);
                          // Momento útil para oferecer os avisos de viagem.
                          void import("@/lib/permission-nudge").then((m) => m.nudgePushPermission("save-route"));
                        } catch (e: any) {
                          setRouteError(e?.message?.includes("Unauthorized") ? "Entre na sua conta para salvar rotas favoritas." : "Não foi possível salvar a rota.");
                        }
                      }}
                    >
                      <Star className="w-4 h-4 mr-1.5" /> {routeSaved ? "Salva" : "Salvar favorita"}
                    </Button>
                    <Button variant="outline" disabled={!canContinueTrip(routeConfirmed, routeLoading)} onClick={async () => {
                      const text = shareTripText({ origin: routeReport.origin.label, dest: routeReport.dest.label, distanceKm: routeReport.distanceKm, chargingMin: routeReport.chargingMin,
                        stops: routeStops.map((st) => ({ name: st.station.name, km: st.routeKm })) });
                      if (typeof navigator.share === "function") {
                        try { await navigator.share({ text }); return; } catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; }
                      }
                      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
                    }}>Compartilhar</Button>
                  </div>
                  <NavAppChooser disabled={!canContinueTrip(routeConfirmed, routeLoading)} origin={routeReport.origin} dest={routeReport.dest}
                    stops={[...routeStops.map((st) => ({ km: st.routeKm, lat: st.station.lat, lng: st.station.lng })), ...routeWaypoints.map((w) => ({ km: w.routeKm, lat: w.lat, lng: w.lng }))].sort((x, y) => x.km - y.km)} />
                </div>
              )}
            </div>
          </DrawerContent>
        </Drawer>

        {/* Selected station detail panel (single unified panel — no duplicate Leaflet popup) */}
        {selectedStation && (
          <SelectedStationPanel
            station={selectedStation}
            onClose={() => setSelectedStation(null)}
            onRatingUpdate={(id, avg, count) => {
              setStations((prev) =>
                prev.map((s) => s.id === id ? { ...s, ratingAvg: avg, ratingCount: count } : s)
              );
            }}
            onNavigate={navigate}
          />
        )}

        {/* ── Consulta de placa oculta temporariamente ── */}

      </div>
    </Layout>
  );
}

function NavAppChooser({ disabled, origin, dest, stops }: { disabled: boolean; origin: { lat: number; lng: number }; dest: { lat: number; lng: number }; stops: { lat: number; lng: number }[] }) {
  const [open, setOpen] = useNavState(false);
  const isIos = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
  const apps: { id: NavApp; label: string }[] = [
    { id: "google", label: "Google Maps" },
    { id: "waze", label: "Waze" },
    ...(isIos ? [{ id: "apple" as NavApp, label: "Apple Mapas" }] : []),
  ];
  const go = (app: NavApp) => {
    const url = navAppUrl(app, origin, stops, dest);
    if (url.startsWith("http")) window.open(url, "_blank", "noopener"); else window.location.href = url;
    setOpen(false);
  };
  return (
    <div className="space-y-1.5">
      <Button className="min-h-12 w-full text-base font-semibold" disabled={disabled} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Navigation /> Iniciar rota
      </Button>
      {open && (
        <div className="space-y-1.5 rounded-xl border bg-card p-2">
          <p className="px-1 text-xs font-medium text-muted-foreground">Abrir a rota em:</p>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${apps.length}, minmax(0, 1fr))` }}>
            {apps.map((a) => <Button key={a.id} variant="outline" className="min-h-11" onClick={() => go(a.id)}>{a.label}</Button>)}
          </div>
          {stops.length > 0 && <p className="px-1 text-[11px] text-muted-foreground">Só o Google Maps inclui todas as paradas. Waze e Apple Mapas levam até a próxima recarga.</p>}
        </div>
      )}
    </div>
  );
}
