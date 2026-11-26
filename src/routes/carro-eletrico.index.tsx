import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listAllModels, type ModelIndexEntry } from "@/lib/programmatic-seo.functions";

const modelsQuery = queryOptions({
  queryKey: ["seo", "models", "all"],
  queryFn: () => listAllModels(),
  staleTime: 60 * 60 * 1000,
});

export const Route = createFileRoute("/carro-eletrico/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(modelsQuery),
  head: () => {
    const url = "https://hub.volticar.com.br/carro-eletrico";
    const title = "Carros elétricos e híbridos no Brasil — Catálogo completo | VoltiCar";
    const description = "Catálogo de carros elétricos (BEV), híbridos (HEV) e plug-in (PHEV) vendidos no Brasil: BYD, Chery, GWM, Tesla, VW, Toyota e mais.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "keywords", content: "carro elétrico brasil, híbrido brasil, PHEV, BEV, catálogo carro elétrico, modelos elétricos" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "website" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: ModelsIndex,
});

function ModelsIndex() {
  const { data } = useSuspenseQuery(modelsQuery);
  const byBrand = new Map<string, { name: string; models: ModelIndexEntry[] }>();
  for (const m of data) {
    const cur = byBrand.get(m.brand_slug) ?? { name: m.brand_name, models: [] };
    cur.models.push(m);
    byBrand.set(m.brand_slug, cur);
  }
  const brands = Array.from(byBrand.entries()).sort((a, b) => a[1].name.localeCompare(b[1].name));

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 space-y-8">
      <header className="space-y-3">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Carros elétricos e híbridos no Brasil</h1>
        <p className="text-base md:text-lg text-muted-foreground">
          Catálogo dos principais modelos <strong>elétricos (BEV)</strong>, <strong>híbridos (HEV)</strong> e <strong>plug-in (PHEV)</strong> disponíveis no mercado brasileiro. Selecione um modelo para ver detalhes, oficinas e unidades à venda.
        </p>
      </header>
      {brands.map(([brandSlug, brand]) => (
        <section key={brandSlug}>
          <h2 className="text-xl font-semibold mb-3">{brand.name}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {brand.models.map((m) => (
              <li key={m.model_slug}>
                <Link
                  to="/carro-eletrico/$marca/$modelo"
                  params={{ marca: m.brand_slug, modelo: m.model_slug }}
                  className="block rounded-lg border p-3 hover:border-primary hover:bg-primary/5 transition"
                >
                  <span className="font-semibold text-sm">{m.model_name}</span>
                  {m.type && <span className="text-xs text-muted-foreground ml-2">({m.type})</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}