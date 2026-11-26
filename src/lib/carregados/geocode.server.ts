// Geocodificação pelo OpenStreetMap (Nominatim): no máximo 1 consulta por segundo.
const UA = "VoltiCarHub/1.0 (+https://hub.volticar.com.br)";
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function geocode(address: string): Promise<{ lat: number; lng: number } | null> {
  const u = new URL("https://nominatim.openstreetmap.org/search");
  u.searchParams.set("q", address);
  u.searchParams.set("format", "json");
  u.searchParams.set("limit", "1");
  u.searchParams.set("countrycodes", "br");
  const res = await fetch(u, { headers: { "User-Agent": UA, "Accept-Language": "pt-BR" } });
  if (!res.ok) return null;
  const arr = (await res.json()) as Array<{ lat: string; lon: string }>;
  const f = arr[0];
  return f ? { lat: Number(f.lat), lng: Number(f.lon) } : null;
}

// Tentativas do endereço mais completo ao mais simples (rua + cidade), nunca só pelo nome.
export function addressCandidates(address: string, city?: string): string[] {
  const noCep = address.replace(/,?\s*\d{5}-?\d{3}/, "").replace(/,?\s*Brasil\s*$/i, "").trim();
  const street = (address.split(" - ")[0] ?? "").replace(/,?\s*(S\/N|SN|km\s*[\d,.]+)/gi, "").trim();
  const out = [address, noCep];
  if (street && city) out.push(`${street}, ${city}`);
  return [...new Set(out)];
}

export async function geocodeAddress(address: string, city?: string) {
  for (const cand of addressCandidates(address, city)) {
    const c = await geocode(cand);
    await sleep(1100);
    if (c) return c;
  }
  return null;
}
