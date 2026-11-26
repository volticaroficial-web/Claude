import { createFileRoute } from "@tanstack/react-router";

// Catalog browsing endpoints for the FIPE manual selector.
// GET ?step=brands
// GET ?step=models&brand=CODE
// GET ?step=years&brand=CODE&model=CODE
// Proxies https://parallelum.com.br/fipe/api/v1/carros and caches in-memory.

const FIPE_BASE = "https://parallelum.com.br/fipe/api/v1/carros";

const cache = new Map<string, { at: number; data: unknown }>();
const TTL = 1000 * 60 * 60 * 6;

async function fcache<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data as T;
  const data = await fetcher();
  cache.set(key, { at: Date.now(), data });
  return data;
}

async function fipeFetch<T>(path: string): Promise<T> {
  const r = await fetch(`${FIPE_BASE}${path}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) throw new Error(`FIPE ${path} → ${r.status}`);
  return (await r.json()) as T;
}

export const Route = createFileRoute("/api/garage/fipe-catalog")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        const step = u.searchParams.get("step");
        try {
          if (step === "brands") {
            const brands = await fcache<{ codigo: string; nome: string }[]>(
              "brands",
              () => fipeFetch("/marcas"),
            );
            return Response.json(brands);
          }
          if (step === "models") {
            const brand = u.searchParams.get("brand");
            if (!brand) return Response.json({ error: "brand required" }, { status: 400 });
            const data = await fcache<{ modelos: { codigo: number; nome: string }[] }>(
              `models:${brand}`,
              () => fipeFetch(`/marcas/${brand}/modelos`),
            );
            return Response.json(data.modelos);
          }
          if (step === "years") {
            const brand = u.searchParams.get("brand");
            const model = u.searchParams.get("model");
            if (!brand || !model) return Response.json({ error: "brand+model required" }, { status: 400 });
            const years = await fcache<{ codigo: string; nome: string }[]>(
              `years:${brand}:${model}`,
              () => fipeFetch(`/marcas/${brand}/modelos/${model}/anos`),
            );
            return Response.json(years);
          }
          return Response.json({ error: "invalid step" }, { status: 400 });
        } catch (err) {
          return Response.json({ error: (err as Error).message }, { status: 502 });
        }
      },
    },
  },
});
