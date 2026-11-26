import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Planejador de rota — dados reais.
 *
 * Geocoding, autocomplete e rotas por estrada: Google Maps via conector
 * (conta da VoltiCar já configurada). Nada de serviços de demonstração.
 * Pedágios: tabela public.toll_plazas (cadastro administrativo com tarifa e
 * data de referência). Quando não há praça cadastrada no corredor da rota, o
 * relatório informa explicitamente que não há base de pedágio — nunca estima.
 */

export type RoutePoint = [number, number]; // [lat, lng]

export type TollPlaza = {
  id: string;
  name: string;
  highway: string | null;
  concessionaire: string | null;
  state: string | null;
  lat: number;
  lng: number;
  fareCar: number | null;
  fareReferenceDate: string | null;
  source: string | null;
};

export type PlannedRoute = {
  distanceKm: number;
  durationMin: number;
  polyline: RoutePoint[];
  origin: { lat: number; lng: number; label: string };
  dest: { lat: number; lng: number; label: string };
  tolls: TollPlaza[];
  tollTotal: number | null;
  tollDataAvailable: boolean;
  tollMissingFare: number;
  /** Valor de pedágio do trajeto calculado pelo Google Maps (tarifa de automóvel), em R$. */
  tollEstimate: number | null;
};

export type PlaceSuggestion = { placeId: string; label: string };

function haversine(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/* ─────────────────────── Google Maps (gateway) ─────────────────────── */

function googleHeaders(extra?: Record<string, string>) {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
  if (!lovableKey || !mapsKey) {
    throw new Error("Integração de mapas não configurada. Avise o suporte da VoltiCar.");
  }
  return {
    Authorization: `Bearer ${lovableKey}`,
    "X-Connection-Api-Key": mapsKey,
    "Content-Type": "application/json",
    ...(extra ?? {}),
  };
}

const GATEWAY = "https://connector-gateway.lovable.dev/google_maps";

async function googleFetch(path: string, init: RequestInit, fieldMask?: string): Promise<any> {
  const t0 = Date.now();
  const res = await fetch(`${GATEWAY}${path}`, {
    ...init,
    signal: AbortSignal.timeout(20000),
    headers: googleHeaders(fieldMask ? { "X-Goog-FieldMask": fieldMask } : undefined),
  });
  if (res.status === 403) {
    // Chave do servidor com restrição — configuração da conta, não falha transitória.
    const body = await res.text().catch(() => "");
    console.error(`[planner] Google Maps 403: ${body}`);
    throw new Error("Serviço de mapas indisponível. Avise o suporte da VoltiCar (código 403).");
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`[planner] Google Maps ${res.status}: ${body}`);
    throw new Error(`Serviço de mapas indisponível no momento (${res.status}). Tente novamente em instantes.`);
  }
  const out = await res.json();
  console.log(`[planner] google ${path.split("?")[0]} ${Date.now() - t0}ms`);
  return out;
}

async function geocodeServer(q: string): Promise<{ lat: number; lng: number; label: string } | null> {
  const json = await googleFetch(
    `/maps/api/geocode/json?address=${encodeURIComponent(q)}&components=country:br&language=pt-BR`,
    { method: "GET" },
  );
  const r = json?.results?.[0];
  if (!r?.geometry?.location) return null;
  return { lat: r.geometry.location.lat, lng: r.geometry.location.lng, label: r.formatted_address ?? q };
}

/** Decodifica polilinha codificada do Google Routes em [lat, lng]. */
function decodePolyline(encoded: string): RoutePoint[] {
  const points: RoutePoint[] = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let shift = 0, result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0; result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

/* ───────────────────────── Autocomplete de endereços ───────────────────────── */

type SuggestInput = {
  input: string;
  sessionToken: string;
  lat?: number;
  lng?: number;
};

export const suggestPlaces = createServerFn({ method: "POST" })
  .inputValidator((d: SuggestInput) => {
    if (!d || typeof d.input !== "string" || typeof d.sessionToken !== "string") {
      throw new Error("Entrada inválida.");
    }
    return { input: d.input.trim().slice(0, 120), sessionToken: d.sessionToken.slice(0, 64), lat: d.lat, lng: d.lng };
  })
  .handler(async ({ data }): Promise<PlaceSuggestion[]> => {
    if (data.input.length < 2) return [];
    const body: any = {
      input: data.input,
      sessionToken: data.sessionToken,
      includedRegionCodes: ["br"],
      languageCode: "pt-BR",
    };
    if (typeof data.lat === "number" && typeof data.lng === "number") {
      body.locationBias = { circle: { center: { latitude: data.lat, longitude: data.lng }, radius: 50000.0 } };
    }
    const json = await googleFetch(
      "/places/v1/places:autocomplete",
      { method: "POST", body: JSON.stringify(body) },
      "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text",
    );
    const out: PlaceSuggestion[] = [];
    for (const s of json?.suggestions ?? []) {
      const p = s?.placePrediction;
      if (p?.placeId && p?.text?.text) out.push({ placeId: p.placeId, label: p.text.text });
      if (out.length >= 6) break;
    }
    return out;
  });

export const resolvePlace = createServerFn({ method: "POST" })
  .inputValidator((d: { placeId: string; sessionToken?: string }) => {
    if (!d || typeof d.placeId !== "string" || !d.placeId.trim()) throw new Error("Entrada inválida.");
    return { placeId: d.placeId.trim().slice(0, 128), sessionToken: typeof d.sessionToken === "string" ? d.sessionToken.slice(0, 64) : undefined };
  })
  .handler(async ({ data }): Promise<{ lat: number; lng: number; label: string } | null> => {
    const qs = data.sessionToken ? `?sessionToken=${encodeURIComponent(data.sessionToken)}` : "";
    const json = await googleFetch(
      `/places/v1/places/${encodeURIComponent(data.placeId)}${qs}`,
      { method: "GET" },
      "id,formattedAddress,location",
    );
    if (!json?.location) return null;
    return { lat: json.location.latitude, lng: json.location.longitude, label: json.formattedAddress ?? "" };
  });

/* ───────────────────────── Cálculo de rota ───────────────────────── */

type PlanInput = {
  origin: string;
  dest: string;
  originLat?: number;
  originLng?: number;
  destLat?: number;
  destLng?: number;
  /** Paradas intermediárias escolhidas pelo usuário (até 5, na ordem da viagem). */
  waypoints?: Array<{ lat: number; lng: number; label: string }>;
};

export const planRoute = createServerFn({ method: "POST" })
  .inputValidator((d: PlanInput) => {
    if (!d || typeof d.origin !== "string" || typeof d.dest !== "string" || !d.origin.trim() || !d.dest.trim()) {
      throw new Error("Informe origem e destino.");
    }
    const wps = Array.isArray(d.waypoints) ? d.waypoints : [];
    if (wps.length > 5) throw new Error("Use no máximo 5 paradas.");
    for (const w of wps) {
      if (!w || !Number.isFinite(w.lat) || !Number.isFinite(w.lng) || Math.abs(w.lat) > 90 || Math.abs(w.lng) > 180) {
        throw new Error("Parada inválida. Escolha cada parada pela lista de sugestões.");
      }
    }
    return { ...d, waypoints: wps.map((w) => ({ lat: w.lat, lng: w.lng, label: String(w.label ?? "").slice(0, 200) })) };
  })
  .handler(async ({ data }): Promise<PlannedRoute> => {
    const origin =
      typeof data.originLat === "number" && typeof data.originLng === "number"
        ? { lat: data.originLat, lng: data.originLng, label: data.origin }
        : await geocodeServer(data.origin);
    if (!origin) throw new Error("Não encontrei a origem. Escolha uma das sugestões da lista.");

    const dest =
      typeof data.destLat === "number" && typeof data.destLng === "number"
        ? { lat: data.destLat, lng: data.destLng, label: data.dest }
        : await geocodeServer(data.dest);
    if (!dest) throw new Error("Não encontrei o destino. Escolha uma das sugestões da lista.");

    // Rota real por estrada (Google Routes)
    const json = await googleFetch(
      "/routes/directions/v2:computeRoutes",
      {
        method: "POST",
        body: JSON.stringify({
          origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
          destination: { location: { latLng: { latitude: dest.lat, longitude: dest.lng } } },
          ...(data.waypoints?.length
            ? { intermediates: data.waypoints.map((w) => ({ location: { latLng: { latitude: w.lat, longitude: w.lng } } })) }
            : {}),
          travelMode: "DRIVE",
          routingPreference: "TRAFFIC_UNAWARE",
          extraComputations: ["TOLLS"],
          routeModifiers: { vehicleInfo: { emissionType: "ELECTRIC" } },
          languageCode: "pt-BR",
          units: "METRIC",
        }),
      },
      "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.travelAdvisory.tollInfo",
    );
    const route = json?.routes?.[0];
    if (!route?.distanceMeters || !route?.duration || !route?.polyline?.encodedPolyline) {
      throw new Error("Não foi possível traçar uma rota por estrada entre esses pontos.");
    }
    // Pedágio do trajeto (Google Maps, tarifa de automóvel) — fonte oficial das concessionárias.
    let tollEstimate: number | null = null;
    const prices = route?.travelAdvisory?.tollInfo?.estimatedPrice;
    if (Array.isArray(prices)) {
      const brl = prices.find((p: any) => p?.currencyCode === "BRL") ?? prices[0];
      if (brl) tollEstimate = Number(brl.units ?? 0) + Number(brl.nanos ?? 0) / 1e9;
    }

    const polyline = decodePolyline(route.polyline.encodedPolyline);
    if (polyline.length < 2) throw new Error("Rota traçada sem pontos suficientes.");
    const distanceKm = route.distanceMeters / 1000;
    const durationMin = Number(String(route.duration).replace(/s$/, "")) / 60;

    // Praças de pedágio no corredor da rota (até 3 km do traçado)
    const lats = polyline.map((p) => p[0]);
    const lngs = polyline.map((p) => p[1]);
    const pad = 0.1;
    // Consulta REST direta com prazo curto: o pedágio é complementar e nunca pode travar o cálculo.
    let plazas: any[] = [];
    try {
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
      const qs = new URLSearchParams();
      qs.set("select", "id,name,highway,concessionaire,state,lat,lng,fare_car,fare_reference_date,source");
      qs.append("lat", `gte.${Math.min(...lats) - pad}`);
      qs.append("lat", `lte.${Math.max(...lats) + pad}`);
      qs.append("lng", `gte.${Math.min(...lngs) - pad}`);
      qs.append("lng", `lte.${Math.max(...lngs) + pad}`);
      const r = await fetch(`${process.env["SUPABASE_URL"]}/rest/v1/toll_plazas?${qs}`, {
        headers: { apikey: key, ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }) },
        signal: AbortSignal.timeout(6000),
      });
      if (r.ok) plazas = await r.json();
      else console.error(`[planner] pedágios ${r.status}`);
    } catch (e) {
      console.error("[planner] pedágios indisponíveis", e);
    }

    // Amostra o traçado para acelerar a checagem de proximidade
    const step = Math.max(1, Math.floor(polyline.length / 600));
    const sample = polyline.filter((_, i) => i % step === 0);

    const tolls: TollPlaza[] = [];
    for (const p of (plazas ?? []) as any[]) {
      let near = false;
      for (const [lat, lng] of sample) {
        if (haversine(lat, lng, p.lat, p.lng) <= 3) { near = true; break; }
      }
      if (!near) continue;
      tolls.push({
        id: p.id,
        name: p.name,
        highway: p.highway,
        concessionaire: p.concessionaire,
        state: p.state,
        lat: p.lat,
        lng: p.lng,
        fareCar: p.fare_car === null ? null : Number(p.fare_car),
        fareReferenceDate: p.fare_reference_date,
        source: p.source,
      });
    }

    // Ordena as praças pela posição ao longo da rota
    tolls.sort((a, b) => {
      const idx = (t: TollPlaza) => {
        let best = Infinity, bestI = 0;
        sample.forEach(([lat, lng], i) => {
          const d = haversine(lat, lng, t.lat, t.lng);
          if (d < best) { best = d; bestI = i; }
        });
        return bestI;
      };
      return idx(a) - idx(b);
    });

    const withFare = tolls.filter((t) => typeof t.fareCar === "number");
    const tollTotal = withFare.length ? withFare.reduce((s, t) => s + (t.fareCar ?? 0), 0) : null;

    return {
      distanceKm,
      durationMin,
      polyline,
      origin,
      dest,
      tolls,
      tollTotal,
      tollDataAvailable: tolls.length > 0 || tollEstimate !== null,
      tollMissingFare: tolls.length - withFare.length,
      tollEstimate,
    };
  });

/* ───────────────────────── Rotas salvas ───────────────────────── */

export type SavedRoute = {
  id: string;
  name: string;
  originLabel: string;
  originLat: number;
  originLng: number;
  destLabel: string;
  destLat: number;
  destLng: number;
  distanceKm: number | null;
  durationMin: number | null;
  stops: Array<{ id: string; name: string; city: string | null; lat: number; lng: number }>;
  energyKwh: number | null;
  energyCost: number | null;
  tollCost: number | null;
  isFavorite: boolean;
  params: Record<string, number | string | boolean | null>;
  createdAt: string;
};

function mapRoute(r: any): SavedRoute {
  return {
    id: r.id,
    name: r.name,
    originLabel: r.origin_label,
    originLat: r.origin_lat,
    originLng: r.origin_lng,
    destLabel: r.dest_label,
    destLat: r.dest_lat,
    destLng: r.dest_lng,
    distanceKm: r.distance_km === null ? null : Number(r.distance_km),
    durationMin: r.duration_min === null ? null : Number(r.duration_min),
    stops: r.stops ?? [],
    energyKwh: r.energy_kwh === null ? null : Number(r.energy_kwh),
    energyCost: r.energy_cost === null ? null : Number(r.energy_cost),
    tollCost: r.toll_cost === null ? null : Number(r.toll_cost),
    isFavorite: !!r.is_favorite,
    params: r.params ?? {},
    createdAt: r.created_at,
  };
}

export const listSavedRoutes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SavedRoute[]> => {
    const { data, error } = await context.supabase
      .from("saved_routes")
      .select("*")
      .order("is_favorite", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapRoute);
  });

export const saveRoute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: Omit<SavedRoute, "id" | "createdAt" | "isFavorite"> & { isFavorite?: boolean }) => d)
  .handler(async ({ data, context }): Promise<SavedRoute> => {
    const { data: row, error } = await context.supabase
      .from("saved_routes")
      .insert({
        user_id: context.userId,
        name: data.name,
        origin_label: data.originLabel,
        origin_lat: data.originLat,
        origin_lng: data.originLng,
        dest_label: data.destLabel,
        dest_lat: data.destLat,
        dest_lng: data.destLng,
        distance_km: data.distanceKm,
        duration_min: data.durationMin,
        stops: data.stops,
        energy_kwh: data.energyKwh,
        energy_cost: data.energyCost,
        toll_cost: data.tollCost,
        is_favorite: data.isFavorite ?? false,
        params: data.params as any,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapRoute(row);
  });

export const toggleRouteFavorite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; isFavorite: boolean }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("saved_routes")
      .update({ is_favorite: data.isFavorite })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteSavedRoute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("saved_routes").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
