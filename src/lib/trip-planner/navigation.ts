type P = { lat: number; lng: number };
const s = (p: P) => `${p.lat},${p.lng}`;

/**
 * One "Iniciar rota" link. With stops we must use Google Maps (the only app whose
 * public link accepts waypoints); without stops we use the phone's native map link
 * so the OS offers every installed navigation app.
 */
export function startNavigationUrl(origin: P, stops: P[], dest: P, userAgent: string) {
  if (stops.length > 0) {
    const waypoints = stops.map(s).join("|");
    return { url: `https://www.google.com/maps/dir/?api=1&origin=${s(origin)}&destination=${s(dest)}&waypoints=${encodeURIComponent(waypoints)}&travelmode=driving`, multiStop: true };
  }
  if (/android/i.test(userAgent)) return { url: `geo:${s(dest)}?q=${s(dest)}`, multiStop: false };
  if (/iphone|ipad|ipod/i.test(userAgent)) return { url: `maps://?saddr=${s(origin)}&daddr=${s(dest)}&dirflg=d`, multiStop: false };
  return { url: `https://www.google.com/maps/dir/?api=1&origin=${s(origin)}&destination=${s(dest)}&travelmode=driving`, multiStop: false };
}

export function shareTripText(p: { origin: string; dest: string; distanceKm: number; chargingMin: number; stops: { name: string; km: number }[] }) {
  return [
    `Viagem ${p.origin} → ${p.dest}`,
    `${Math.round(p.distanceKm)} km · recargas ~${Math.round(p.chargingMin)} min`,
    ...[...p.stops].sort((a, b) => a.km - b.km).map((st, i) => `${i + 1}ª recarga: ${st.name} (km ${Math.round(st.km)})`),
    "Planejado na VoltiCar: https://hub.volticar.com.br/mapa-recarga",
  ].join("\n");
}

export type NavApp = "google" | "waze" | "apple";

/**
 * Link for the app the driver picked. Only Google Maps accepts charging stops
 * by link; Waze and Apple Maps go to the first stop (or destination) so the
 * driver never skips a planned recharge.
 */
export function navAppUrl(app: NavApp, origin: P, stops: P[], dest: P) {
  const next = stops[0] ?? dest;
  if (app === "waze") return `https://waze.com/ul?ll=${s(next)}&navigate=yes`;
  if (app === "apple") return `maps://?saddr=${s(origin)}&daddr=${s(next)}&dirflg=d`;
  return startNavigationUrl(origin, stops, dest, "").url;
}
