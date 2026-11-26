import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * SEO server functions for the classifieds (Vehica / volticar.com.br).
 *
 * The upstream REST API has no per-id endpoint, so we fetch the collection
 * once and keep it in a short-lived in-memory cache. This also removes a
 * ~1s upstream round-trip from every listing page render.
 */

export interface ListingSeo {
  id: number;
  slug: string;
  nome: string;
  marca: string | null;
  modelo: string | null;
  ano: string | null;
  sistema: string | null;
  cambio: string | null;
  cor: string | null;
  quilometragem: number | null;
  preco: number | null;
  cidade: string;
  estado: string;
  thumbnail: string | null;
  descricao: string;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
let cache: { at: number; items: ListingSeo[] } | null = null;

function toSeo(v: any): ListingSeo {
  return {
    id: Number(v.id),
    slug: String(v.slug ?? v.id),
    nome: String(v.nome ?? ""),
    marca: v.marca ?? null,
    modelo: v.modelo ?? null,
    ano: v.ano ?? null,
    sistema: v.sistema ?? null,
    cambio: v.cambio ?? null,
    cor: v.cor ?? null,
    quilometragem: typeof v.quilometragem === "number" ? v.quilometragem : null,
    preco: typeof v.preco === "number" ? v.preco : null,
    cidade: v.cidade ?? "",
    estado: v.estado ?? "",
    thumbnail: v.thumbnail ?? null,
    descricao: String(v.descricao ?? "").slice(0, 400),
  };
}

async function loadAll(): Promise<ListingSeo[]> {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_TTL_MS) return cache.items;
  try {
    const { vehicaFetch, mapVehicaToVeiculo } = await import("@/lib/vehica.server");
    const data = await vehicaFetch({ per_page: 200 });
    const items = (data.results || []).map(mapVehicaToVeiculo).map(toSeo);
    cache = { at: now, items };
    return items;
  } catch {
    // Mantém o cache anterior se a origem falhar; sem dados inventados.
    return cache?.items ?? [];
  }
}

export const getListingSeo = createServerFn({ method: "GET" })
  .inputValidator((raw) => z.object({ id: z.string().min(1).max(120) }).parse(raw))
  .handler(async ({ data }): Promise<ListingSeo | null> => {
    const all = await loadAll();
    const numeric = Number(data.id);
    return (
      all.find((v) => v.id === numeric || v.slug === data.id) ?? null
    );
  });

// ---------------------------------------------------------------------------
// Páginas de cidade: "comprar carro elétrico em <cidade>"
// ---------------------------------------------------------------------------

function norm(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export interface CityListingsResult {
  citySlug: string;
  cityName: string | null;
  state: string | null;
  total: number;
  minPrice: number | null;
  maxPrice: number | null;
  brands: string[];
  listings: ListingSeo[];
}

export const getCityListings = createServerFn({ method: "GET" })
  .inputValidator((raw) => z.object({ cidade: z.string().min(1).max(80) }).parse(raw))
  .handler(async ({ data }): Promise<CityListingsResult> => {
    const all = await loadAll();
    const listings = all.filter((v) => v.cidade && norm(v.cidade) === data.cidade);
    const prices = listings.map((v) => v.preco).filter((p): p is number => typeof p === "number" && p > 0);
    const brands = Array.from(new Set(listings.map((v) => v.marca).filter((b): b is string => !!b))).sort();
    return {
      citySlug: data.cidade,
      cityName: listings[0]?.cidade ?? null,
      state: listings[0]?.estado || null,
      total: listings.length,
      minPrice: prices.length ? Math.min(...prices) : null,
      maxPrice: prices.length ? Math.max(...prices) : null,
      brands,
      listings,
    };
  });

export interface CityIndexEntry {
  slug: string;
  name: string;
  state: string;
  count: number;
}

export const listListingCities = createServerFn({ method: "GET" }).handler(
  async (): Promise<CityIndexEntry[]> => {
    const all = await loadAll();
    const map = new Map<string, CityIndexEntry>();
    for (const v of all) {
      if (!v.cidade) continue;
      const slug = norm(v.cidade);
      if (!slug) continue;
      const cur = map.get(slug);
      if (cur) cur.count += 1;
      else map.set(slug, { slug, name: v.cidade, state: v.estado || "", count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  },
);

export const listListingSlugs = createServerFn({ method: "GET" }).handler(
  async (): Promise<Array<{ slug: string; id: number }>> => {
    const all = await loadAll();
    return all.map((v) => ({ slug: v.slug, id: v.id }));
  },
);
