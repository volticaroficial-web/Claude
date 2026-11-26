// Vehica REST helper for volticar.com.br classifieds.
const VEHICA_BASE = "https://volticar.com.br/wp-json/vehica/v1";

type VehicaResponse = { resultsCount: number; results: any[] };

// O WordPress de origem responde em ~1s. Guardamos a resposta por alguns
// minutos para que as páginas do hub não paguem esse custo a cada acesso.
const VEHICA_TTL_MS = 2 * 60 * 1000;
// Tempo máximo que a página espera pela lista nova antes de usar a cópia.
const VEHICA_WAIT_MS = 2500;
// Janela em que a resposta antiga ainda pode ser servida enquanto atualizamos.
const VEHICA_STALE_MS = 60 * 60 * 1000;
const vehicaCache = new Map<string, { at: number; data: VehicaResponse }>();
const vehicaInflight = new Map<string, Promise<VehicaResponse>>();

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function refresh(key: string): Promise<VehicaResponse> {
  const running = vehicaInflight.get(key);
  if (running) return running;
  const prev = vehicaCache.get(key);
  const p = (async () => {
    // Endpoint público (sem login): não conta como tentativa de acesso no site.
    const res = await fetch(key, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`Vehica ${res.status}`);
    const data = (await res.json()) as VehicaResponse;
    vehicaCache.set(key, { at: Date.now(), data });
    try {
      const db = await admin();
      await db.from("vehica_cache").upsert({ key, data: data as any, fetched_at: new Date().toISOString() });
    } catch (e) {
      console.error("[vehica] falha ao salvar cópia:", e);
    }
    return data;
  })()
    .catch((err) => {
      if (prev) return prev.data;
      throw err;
    })
    .finally(() => {
      vehicaInflight.delete(key);
    });
  vehicaInflight.set(key, p);
  return p;
}

// Cópia guardada no banco da Hub: sobrevive entre servidores, então a página
// abre na hora mesmo quando o servidor acabou de iniciar.
async function readStored(key: string): Promise<{ at: number; data: VehicaResponse } | null> {
  try {
    const db = await admin();
    const { data } = await db.from("vehica_cache").select("data, fetched_at").eq("key", key).maybeSingle();
    if (!data) return null;
    return { at: Date.parse(data.fetched_at), data: data.data as unknown as VehicaResponse };
  } catch {
    return null;
  }
}

export async function vehicaFetch(params: Record<string, string | number | undefined> = {}) {
  const u = new URL(`${VEHICA_BASE}/cars`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && v !== null) u.searchParams.set(k, String(v));
  }
  const key = u.toString();
  const now = Date.now();

  let hit = vehicaCache.get(key);
  if (!hit) {
    const stored = await readStored(key);
    if (stored) {
      hit = stored;
      vehicaCache.set(key, stored);
    }
  }
  if (hit && now - hit.at < VEHICA_TTL_MS) return hit.data;
  // Dado vencido: o servidor encerra tarefas soltas após responder, então
  // esperamos a atualização por um tempo curto e, se demorar, usamos a cópia.
  if (hit) {
    const stale = hit.data;
    return Promise.race([
      refresh(key).catch(() => stale),
      new Promise<VehicaResponse>((r) => setTimeout(() => r(stale), VEHICA_WAIT_MS)),
    ]);
  }
  return refresh(key);
}

// Renova, uma por vez, as cópias vencidas (categorias, marcas...). Endpoint
// público, sem login; para no primeiro erro.
export async function refreshStaleVehicaKeys(maxKeys = 30) {
  const db = await admin();
  const cutoff = new Date(Date.now() - VEHICA_TTL_MS).toISOString();
  const { data } = await db.from("vehica_cache").select("key").lt("fetched_at", cutoff).order("fetched_at").limit(maxKeys);
  let ok = 0;
  for (const row of data ?? []) {
    try {
      const res = await fetch(row.key, { headers: { accept: "application/json" } });
      if (!res.ok) break;
      const json = (await res.json()) as VehicaResponse;
      vehicaCache.set(row.key, { at: Date.now(), data: json });
      await db.from("vehica_cache").upsert({ key: row.key, data: json as any, fetched_at: new Date().toISOString() });
      ok++;
      await new Promise((r) => setTimeout(r, 300));
    } catch {
      break;
    }
  }
  return ok;
}

// Atualiza a cópia guardada (usado pela sincronização periódica).
export async function refreshVehicaDefault() {
  const u = new URL(`${VEHICA_BASE}/cars`);
  u.searchParams.set("per_page", "200");
  return refresh(u.toString());
}

function attrByName(attrs: any[], names: string[]) {
  for (const n of names) {
    const a = attrs?.find?.((x) => (x.name || "").toLowerCase() === n.toLowerCase());
    if (a) return a;
  }
  return null;
}

function taxName(a: any): string | null {
  const v = a?.value;
  if (Array.isArray(v) && v[0]?.name) return v[0].name as string;
  return null;
}

function taxNames(a: any): string[] {
  const v = a?.value;
  if (Array.isArray(v)) return v.map((x: any) => x?.name).filter(Boolean);
  return [];
}

function stripHtml(s: string) {
  return (s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function extractPrice(a: any): number | null {
  const v = a?.value;
  if (typeof v === "number") return v;
  if (v && typeof v === "object") {
    const first = Object.values(v).find((x) => typeof x === "number" || (typeof x === "string" && /^\d/.test(x as string)));
    if (typeof first === "number") return first;
    if (typeof first === "string") {
      const n = Number(String(first).replace(/[^\d.]/g, ""));
      return Number.isFinite(n) ? n : null;
    }
  }
  return null;
}

function extractWhatsapp(desc: string): string | null {
  const m = (desc || "").match(/(\+?55\s*)?\(?\d{2}\)?\s*9?\d{4,5}[\s-]?\d{4}/);
  return m ? m[0].replace(/\s+/g, " ").trim() : null;
}

export function mapVehicaToVeiculo(c: any) {
  const attrs: any[] = c.attributes || [];
  const galeriaAttr = attrByName(attrs, ["Galeria", "Gallery"]);
  const imgs: any[] = galeriaAttr?.images || [];
  const galeria: string[] = imgs.map((i: any) => i.url || i.thumb).filter(Boolean);

  const cidadeAttr = attrByName(attrs, ["Sua Cidade", "Cidade", "Localização", "Localizacao"]);
  const loc = cidadeAttr?.value;
  let cidade = "";
  let estado = "";
  let lat: number | null = null;
  let lng: number | null = null;
  if (loc && typeof loc === "object") {
    if (loc.address) {
      const parts = String(loc.address).split(",").map((s: string) => s.trim());
      cidade = parts[0] || "";
      estado = parts[1] || "";
    }
    const rawLat = Number(loc.lat ?? loc.latitude ?? loc.y);
    const rawLng = Number(loc.lng ?? loc.lon ?? loc.longitude ?? loc.x);
    if (Number.isFinite(rawLat) && Number.isFinite(rawLng)) { lat = rawLat; lng = rawLng; }
  }

  const descHtml = c.description || "";
  const descricao = stripHtml(descHtml);

  return {
    id: c.id,
    nome: c.name,
    slug: c.slug,
    url: c.url,
    descricao,
    descricaoHtml: descHtml,
    marca: taxName(attrByName(attrs, ["Marca"])),
    modelo: taxName(attrByName(attrs, ["Modelo"])),
    ano: (attrByName(attrs, ["Ano/Modelo", "Ano"])?.value as string) || null,
    sistema: taxName(attrByName(attrs, ["Sistema"])),
    cambio: taxName(attrByName(attrs, ["Câmbio", "Cambio"])),
    quilometragem: Number(attrByName(attrs, ["Quilometragem", "KM"])?.value) || null,
    cor: taxName(attrByName(attrs, ["Cor"])),
    categoria: taxName(attrByName(attrs, ["Categoria"])),
    tracao: taxName(attrByName(attrs, ["Tração", "Tracao"])),
    portas: taxName(attrByName(attrs, ["Portas"])),
    preco: extractPrice(attrByName(attrs, ["Preço", "Preco", "Price"])),
    cidade,
    estado,
    lat,
    lng,
    thumbnail: galeria[0] || null,
    galeria,
    destaque: !!c.featured,
    opcionais: taxNames(attrByName(attrs, ["Opcionais"])),
    seguranca: taxNames(attrByName(attrs, ["Opcionais de segurança", "Opcionais de seguranca", "Segurança"])),
    vendedor: c.user
      ? { id: c.user.id, nome: c.user.name, url: c.user.url }
      : null,
    whatsapp: extractWhatsapp(descricao),
  };
}

// Prioridade do contato: telefone do cadastro do anunciante no site principal;
// se não houver, o número escrito na descrição do anúncio; senão, nada.
export async function enrichWhatsapp<T extends { whatsapp: string | null; vendedor: { id: number } | null }>(
  veiculos: T[],
): Promise<T[]> {
  try {
    const { getSellerPhones } = await import("./vehica-seller.server");
    const phones = await getSellerPhones(veiculos.map((v) => v.vendedor?.id ?? null));
    for (const v of veiculos) {
      const fromProfile = v.vendedor?.id ? phones.get(v.vendedor.id) : null;
      if (fromProfile) v.whatsapp = fromProfile;
    }
  } catch (e) {
    console.error("[vehica] enrichWhatsapp falhou:", e);
  }
  return veiculos;
}
