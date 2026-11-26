// Pure helpers for the Android Auto / CarPlay screens (no I/O, tested).
export type CarStationRow = {
  id: number; name: string; city: string; state: string; address: string;
  lat: number | null; lng: number | null; power_kw: number | null; connector_type: string | null;
};
export type CarStation = {
  id: number; name: string; subtitle: string; lat: number; lng: number; distanceKm: number | null;
  /** null = não informado no cadastro; telas mostram texto explícito, nunca valor inventado. */
  address: string | null; powerKw: number | null; connectors: string[];
};

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180;
  const h = Math.sin((bLat - aLat) * r / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin((bLng - aLng) * r / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

/** Car screens allow few rows: keep the closest, never invent missing fields. */
export function toCarStations(rows: CarStationRow[], origin: { lat: number; lng: number } | null, limit = 12): CarStation[] {
  return rows
    .filter((s): s is CarStationRow & { lat: number; lng: number } => s.lat != null && s.lng != null)
    .map((s) => {
      const d = origin ? distanceKm(origin.lat, origin.lng, s.lat, s.lng) : null;
      const power = s.power_kw && s.power_kw > 0 ? `${s.power_kw} kW` : "Potência não informada";
      const connector = s.connector_type?.trim() || "Conector não informado";
      const known = (v: string | null | undefined) => { const t = v?.trim(); return t && !/^n[ãa]o informad[oa]$/i.test(t) ? t : ""; };
      const address = [known(s.address), [known(s.city), known(s.state)].filter(Boolean).join(" - ")].filter(Boolean).join(", ");
      return { id: s.id, name: s.name, lat: s.lat, lng: s.lng, distanceKm: d == null ? null : Math.round(d * 10) / 10,
        address: address || null, powerKw: s.power_kw && s.power_kw > 0 ? s.power_kw : null,
        connectors: (s.connector_type ?? "").split(/[,;/|]/).map((c) => c.trim()).filter(Boolean),
        subtitle: `${d == null ? s.city : `${d.toFixed(1)} km`} · ${power} · ${connector}` };
    })
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
    .slice(0, limit);
}

type SavedStop = { name?: unknown; lat?: unknown; lng?: unknown; city?: unknown };
/** Saved trip stops are already in road order; label them "1ª recarga", "2ª recarga"... */
export function toCarTrip(route: { name: string; dest_label: string; dest_lat: number; dest_lng: number; distance_km: number | null; stops: unknown }) {
  const stops = (Array.isArray(route.stops) ? route.stops as SavedStop[] : [])
    .filter((s) => typeof s.lat === "number" && typeof s.lng === "number")
    .map((s, i) => ({ title: `${i + 1}ª recarga`, name: String(s.name ?? "Eletroposto"), city: typeof s.city === "string" ? s.city : null, lat: s.lat as number, lng: s.lng as number }));
  return {
    name: route.name,
    distanceKm: route.distance_km,
    stops,
    dest: { name: route.dest_label, lat: route.dest_lat, lng: route.dest_lng },
  };
}

export type CarVehicleRow = { id: number; nickname: string | null; brand_text: string | null; model_text: string | null; purchase_year: number | null; license_plate: string | null; is_default: boolean };
/** Garage vehicles for the car screen: default first, only registered fields (no invented specs). */
export function toCarVehicles(rows: CarVehicleRow[], limit = 6) {
  return [...rows].sort((a, b) => Number(b.is_default) - Number(a.is_default)).slice(0, limit).map((v) => {
    const model = [v.brand_text, v.model_text].map((s) => s?.trim()).filter(Boolean).join(" ");
    const title = v.nickname?.trim() || model || "Veículo cadastrado";
    const detail = [v.nickname?.trim() ? model : "", v.purchase_year ? String(v.purchase_year) : "", v.license_plate?.trim().toUpperCase() ?? ""].filter(Boolean).join(" · ");
    return { id: v.id, title, detail: detail || "Dados não informados", isDefault: v.is_default };
  });
}
