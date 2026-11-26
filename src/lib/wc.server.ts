// Server-only WooCommerce REST helper (via Lovable Connector Gateway)
export type WcStore = "pecas" | "veiculos";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/woocommerce";

// A loja externa fica atrás de um gateway que às vezes demora ou cai no meio
// da resposta. Uma tentativa única devolvia 500 para a página inteira, então
// cada chamada tem prazo próprio e é repetida quando a falha é passageira.
const WC_TIMEOUT_MS = 10_000;
const WC_MAX_ATTEMPTS = 3;
const WC_BACKOFF_MS = 400;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function wcConnectionKey(store: WcStore): string | undefined {
  // pecas    -> Loja peças     (WOOCOMMERCE_API_KEY)
  // veiculos -> Loja veiculos  (WOOCOMMERCE_API_KEY_1)
  return store === "veiculos" ? process.env.WOOCOMMERCE_API_KEY_1 : process.env.WOOCOMMERCE_API_KEY;
}

export function wcUrl(path: string, params: Record<string, string | number | undefined> = {}, _store: WcStore = "pecas") {
  const p = path.startsWith("/") ? path : `/${path}`;
  const u = new URL(`${GATEWAY_URL}${p}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && v !== null) u.searchParams.set(k, String(v));
  }
  return u.toString();
}

export async function wcFetch<T = any>(path: string, params: Record<string, string | number | undefined> = {}, store: WcStore = "pecas"): Promise<T> {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const connKey = wcConnectionKey(store);
  if (!lovableKey) throw new Error("LOVABLE_API_KEY ausente");
  if (!connKey) throw new Error(`WooCommerce (${store}) não configurado`);

  const url = wcUrl(path, params, store);
  let lastError: Error = new Error(`WooCommerce (${store}): falha inesperada`);

  for (let attempt = 1; attempt <= WC_MAX_ATTEMPTS; attempt++) {
    const outcome = await wcAttempt(url, lovableKey, connKey, store);
    if (outcome.ok) return outcome.data as T;
    lastError = outcome.error;
    if (!outcome.retryable || attempt === WC_MAX_ATTEMPTS) break;
    await sleep(WC_BACKOFF_MS * attempt);
  }
  throw lastError;
}

type WcOutcome = { ok: true; data: unknown } | { ok: false; retryable: boolean; error: Error };

// Uma tentativa isolada: tempo limitado e classificação do erro.
async function wcAttempt(url: string, lovableKey: string, connKey: string, store: WcStore): Promise<WcOutcome> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), WC_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": connKey,
      },
      signal: ctrl.signal,
    });
    if (!res.ok) {
      const body = (await res.text().catch(() => "")).slice(0, 200);
      return {
        ok: false,
        retryable: res.status === 429 || res.status >= 500,
        error: new Error(`WC[${store}] ${res.status}: ${body}`),
      };
    }
    return { ok: true, data: await res.json() };
  } catch (e) {
    // Queda de conexão, redefinição ou tempo esgotado: vale tentar de novo.
    const detail = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    return {
      ok: false,
      retryable: true,
      error: new Error(
        `WooCommerce (${store}): ${ctrl.signal.aborted ? "tempo esgotado" : "sem resposta"} (${detail.slice(0, 120)})`,
      ),
    };
  } finally {
    clearTimeout(timer);
  }
}

// Lista pedidos WooCommerce modificados após uma data ISO. Pagina em memória.
export async function listOrdersModifiedAfter(iso: string, maxPages = 5, store: WcStore = "pecas"): Promise<any[]> {
  const out: any[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const batch = await wcFetch<any[]>(`/orders`, {
      per_page: 100,
      page,
      orderby: "modified",
      order: "asc",
      modified_after: iso,
    }, store);
    if (!Array.isArray(batch) || batch.length === 0) break;
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

// ---------- shape mappers ----------

export function mapProduto(p: any) {
  const images: any[] = p.images || [];
  const gallery = images.map((i: any) => i.src as string);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    permalink: p.permalink,
    price: p.price ? Number(p.price) : null,
    regularPrice: p.regular_price ? Number(p.regular_price) : null,
    salePrice: p.sale_price ? Number(p.sale_price) : null,
    onSale: !!p.on_sale,
    inStock: p.stock_status === "instock",
    stockQuantity: p.stock_quantity ?? null,
    shortDescription: stripHtml(p.short_description || ""),
    description: stripHtml(p.description || ""),
    shortDescriptionHtml: p.short_description || null,
    descriptionHtml: p.description || null,
    thumbnail: gallery[0] ?? null,
    image: gallery[0] ?? null,
    gallery,
    allImages: gallery,
    categories: (p.categories || []).map((c: any) => ({ id: c.id, name: c.name, slug: c.slug })),
    averageRating: p.average_rating ? Number(p.average_rating) : null,
    ratingCount: p.rating_count ?? 0,
    sku: p.sku || null,
    weight: p.weight || null,
    type: p.type || "simple",
    attributes: (p.attributes || []).map((a: any) => ({
      name: a.name,
      slug: a.slug,
      options: a.options || [],
      variation: !!a.variation,
      visible: a.visible !== false,
    })),
  };
}

function stripHtml(s: string) {
  return s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function metaVal(meta: any[], key: string): string | null {
  if (!Array.isArray(meta)) return null;
  const m = meta.find((x) => x.key === key || x.key === `_${key}`);
  return m?.value ?? null;
}

const VEHICLE_META_KEYS = {
  marca: ["marca", "brand", "fabricante"],
  modelo: ["modelo", "model"],
  ano: ["ano", "year", "ano_modelo"],
  sistema: ["sistema", "tipo_combustivel", "combustivel", "powertrain"],
  cambio: ["cambio", "câmbio", "transmission"],
  km: ["quilometragem", "km", "mileage"],
  cor: ["cor", "color"],
  tracao: ["tracao", "tração", "drivetrain"],
  portas: ["portas", "doors"],
  cidade: ["cidade", "city", "localizacao_cidade"],
  estado: ["estado", "uf", "state"],
  whatsapp: ["whatsapp", "telefone", "phone"],
};

function findMeta(meta: any[], keys: string[]): string | null {
  for (const k of keys) {
    const v = metaVal(meta, k);
    if (v) return String(v);
  }
  return null;
}

export function mapVeiculo(p: any) {
  const meta = p.meta_data || [];
  const images: any[] = p.images || [];
  const galeria = images.map((i: any) => i.src as string);
  const cats = (p.categories || []) as any[];
  const sistemaCat = cats.find((c) =>
    /el[eé]tric|h[ií]brid|phev/i.test(c.name || c.slug || "")
  );
  const categoriaCat = cats.find((c) =>
    /suv|hatch|sedan|picape|utilit[aá]rio/i.test(c.name || c.slug || "")
  );
  const kmRaw = findMeta(meta, VEHICLE_META_KEYS.km);
  return {
    id: p.id,
    nome: p.name,
    slug: p.slug,
    url: p.permalink,
    descricao: stripHtml(p.description || p.short_description || ""),
    marca: findMeta(meta, VEHICLE_META_KEYS.marca),
    modelo: findMeta(meta, VEHICLE_META_KEYS.modelo),
    ano: findMeta(meta, VEHICLE_META_KEYS.ano),
    sistema: findMeta(meta, VEHICLE_META_KEYS.sistema) || sistemaCat?.name || null,
    cambio: findMeta(meta, VEHICLE_META_KEYS.cambio),
    quilometragem: kmRaw ? Number(String(kmRaw).replace(/\D/g, "")) || null : null,
    cor: findMeta(meta, VEHICLE_META_KEYS.cor),
    categoria: categoriaCat?.name || null,
    tracao: findMeta(meta, VEHICLE_META_KEYS.tracao),
    portas: findMeta(meta, VEHICLE_META_KEYS.portas),
    preco: p.price ? Number(p.price) : null,
    cidade: findMeta(meta, VEHICLE_META_KEYS.cidade) || "",
    estado: findMeta(meta, VEHICLE_META_KEYS.estado) || "",
    thumbnail: galeria[0] ?? null,
    galeria,
    destaque: !!p.featured,
    opcionais: [],
    seguranca: [],
    vendedor: null,
    whatsapp: findMeta(meta, VEHICLE_META_KEYS.whatsapp),
  };
}
