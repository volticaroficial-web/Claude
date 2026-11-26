import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// -----------------------------------------------------------------------------
// CURATED CITY REGISTRY  (baseado em contagem real de eletropostos no banco)
// Slug -> nome exibível + variantes que aparecem na coluna `city`
// -----------------------------------------------------------------------------
export interface SeoCity {
  slug: string;
  name: string;
  state: string; // sigla UF
  stateName: string;
  aliases: string[]; // valores conhecidos no banco (case-insensitive)
}

export const SEO_CITIES: SeoCity[] = [
  { slug: "brasilia", name: "Brasília", state: "DF", stateName: "Distrito Federal", aliases: ["Brasília", "Brasilia"] },
  { slug: "goiania", name: "Goiânia", state: "GO", stateName: "Goiás", aliases: ["Goiânia", "Goiania"] },
  { slug: "sao-paulo", name: "São Paulo", state: "SP", stateName: "São Paulo", aliases: ["São Paulo", "Sao Paulo"] },
  { slug: "rio-de-janeiro", name: "Rio de Janeiro", state: "RJ", stateName: "Rio de Janeiro", aliases: ["Rio De Janeiro", "Rio de Janeiro"] },
  { slug: "fortaleza", name: "Fortaleza", state: "CE", stateName: "Ceará", aliases: ["Fortaleza"] },
  { slug: "ribeirao-preto", name: "Ribeirão Preto", state: "SP", stateName: "São Paulo", aliases: ["Ribeirão Preto", "Ribeirao Preto"] },
  { slug: "aparecida-de-goiania", name: "Aparecida de Goiânia", state: "GO", stateName: "Goiás", aliases: ["Aparecida De Goiânia", "Aparecida de Goiânia"] },
  { slug: "porto-alegre", name: "Porto Alegre", state: "RS", stateName: "Rio Grande do Sul", aliases: ["Porto Alegre"] },
  { slug: "uberlandia", name: "Uberlândia", state: "MG", stateName: "Minas Gerais", aliases: ["Uberlândia", "Uberlandia"] },
  { slug: "jundiai", name: "Jundiaí", state: "SP", stateName: "São Paulo", aliases: ["Jundiaí", "Jundiai"] },
  { slug: "valparaiso-de-goias", name: "Valparaíso de Goiás", state: "GO", stateName: "Goiás", aliases: ["Valparaíso De Goiás", "Valparaiso De Goias"] },
  { slug: "florianopolis", name: "Florianópolis", state: "SC", stateName: "Santa Catarina", aliases: ["Florianópolis", "Florianopolis"] },
  { slug: "belo-horizonte", name: "Belo Horizonte", state: "MG", stateName: "Minas Gerais", aliases: ["Belo Horizonte"] },
  { slug: "teresina", name: "Teresina", state: "PI", stateName: "Piauí", aliases: ["Teresina"] },
  { slug: "caldas-novas", name: "Caldas Novas", state: "GO", stateName: "Goiás", aliases: ["Caldas Novas"] },
  { slug: "joinville", name: "Joinville", state: "SC", stateName: "Santa Catarina", aliases: ["Joinville"] },
  { slug: "mossoro", name: "Mossoró", state: "RN", stateName: "Rio Grande do Norte", aliases: ["Mossoró", "Mossoro"] },
  { slug: "teresopolis", name: "Teresópolis", state: "RJ", stateName: "Rio de Janeiro", aliases: ["Teresópolis", "Teresopolis"] },
  { slug: "campina-grande", name: "Campina Grande", state: "PB", stateName: "Paraíba", aliases: ["Campina Grande"] },
  { slug: "campos-dos-goytacazes", name: "Campos dos Goytacazes", state: "RJ", stateName: "Rio de Janeiro", aliases: ["Campos Dos Goytacazes", "Campos dos Goytacazes"] },
  { slug: "curitiba", name: "Curitiba", state: "PR", stateName: "Paraná", aliases: ["Curitiba"] },
];

export function findCityBySlug(slug: string): SeoCity | undefined {
  return SEO_CITIES.find((c) => c.slug === slug);
}

// -----------------------------------------------------------------------------
// SERVER FN: recarga por cidade
// -----------------------------------------------------------------------------
export interface CityStationsResult {
  city: SeoCity | null;
  total: number;
  verified: number;
  fastCount: number; // >= 50 kW
  connectors: string[]; // union de connector_type
  stations: Array<{
    id: string;
    slug: string;
    name: string;
    address: string | null;
    power_kw: number | null;
    connector_type: string | null;
    network: string | null;
    is_verified: boolean;
    rating_avg: number | null;
    rating_count: number | null;
  }>;
}

export const getCityStations = createServerFn({ method: "GET" })
  .inputValidator((raw) => z.object({ slug: z.string().min(1).max(80) }).parse(raw))
  .handler(async ({ data }): Promise<CityStationsResult> => {
    const city = findCityBySlug(data.slug);
    if (!city) return { city: null, total: 0, verified: 0, fastCount: 0, connectors: [], stations: [] };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const orExpr = city.aliases.map((a) => `city.ilike.${a}`).join(",");
    const { data: rows } = await supabaseAdmin
      .from("charging_stations")
      .select("id,name,address,power_kw,connector_type,network,is_verified,rating_avg,rating_count")
      .or(orExpr)
      .order("is_verified", { ascending: false })
      .order("power_kw", { ascending: false, nullsFirst: false })
      .limit(60);
    const list = (rows ?? []) as Array<{
      id: string | number;
      name: string;
      address: string | null;
      power_kw: number | null;
      connector_type: string | null;
      network: string | null;
      is_verified: boolean;
      rating_avg: number | null;
      rating_count: number | null;
    }>;
    const connectorsSet = new Set<string>();
    let fastCount = 0;
    let verified = 0;
    for (const s of list) {
      if (s.connector_type) s.connector_type.split(/[,;/]/).forEach((c) => connectorsSet.add(c.trim()));
      if ((s.power_kw ?? 0) >= 50) fastCount += 1;
      if (s.is_verified) verified += 1;
    }
    return {
      city,
      total: list.length,
      verified,
      fastCount,
      connectors: Array.from(connectorsSet).filter(Boolean).sort(),
      stations: list.map((s) => ({
        ...s,
        id: String(s.id),
        slug: `${(s.name || "eletroposto")
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")}-${String(s.id).slice(0, 8)}`,
      })),
    };
  });

// -----------------------------------------------------------------------------
// SERVER FN: modelo de carro elétrico/híbrido
// -----------------------------------------------------------------------------
export interface ModelPageResult {
  brand: { slug: string; name: string; logo_url: string | null } | null;
  model: {
    slug: string;
    name: string;
    type: string | null;
    image_url: string | null;
  } | null;
  siblingModels: Array<{ slug: string; name: string; image_url: string | null; type: string | null }>;
}

export const getModelPage = createServerFn({ method: "GET" })
  .inputValidator((raw) => z.object({ marca: z.string().min(1), modelo: z.string().min(1) }).parse(raw))
  .handler(async ({ data }): Promise<ModelPageResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: brand } = await supabaseAdmin
      .from("vehicle_brands")
      .select("id,slug,name,logo_url")
      .eq("slug", data.marca)
      .maybeSingle();
    if (!brand) return { brand: null, model: null, siblingModels: [] };
    const { data: model } = await supabaseAdmin
      .from("vehicle_models")
      .select("slug,name,type,image_url")
      .eq("brand_id", brand.id)
      .eq("slug", data.modelo)
      .maybeSingle();
    const { data: siblings } = await supabaseAdmin
      .from("vehicle_models")
      .select("slug,name,type,image_url")
      .eq("brand_id", brand.id)
      .neq("slug", data.modelo)
      .limit(12);
    return {
      brand: { slug: brand.slug, name: brand.name, logo_url: brand.logo_url },
      model: model ?? null,
      siblingModels: (siblings ?? []) as ModelPageResult["siblingModels"],
    };
  });

// -----------------------------------------------------------------------------
// SERVER FN: listagem de todos os modelos (para hub /carro-eletrico e sitemap)
// -----------------------------------------------------------------------------
export interface ModelIndexEntry {
  brand_slug: string;
  brand_name: string;
  model_slug: string;
  model_name: string;
  type: string | null;
  image_url: string | null;
}

export const listAllModels = createServerFn({ method: "GET" }).handler(async (): Promise<ModelIndexEntry[]> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("vehicle_models")
    .select("slug,name,type,image_url,brand:vehicle_brands!inner(slug,name)")
    .order("name")
    .limit(500);
  return ((data ?? []) as any[]).map((m) => ({
    brand_slug: m.brand.slug,
    brand_name: m.brand.name,
    model_slug: m.slug,
    model_name: m.name,
    type: m.type ?? null,
    image_url: m.image_url ?? null,
  }));
});