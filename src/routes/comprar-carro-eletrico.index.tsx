import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listListingCities } from "@/lib/listing-seo.functions";

const citiesQuery = queryOptions({
  queryKey: ["seo", "comprar-carro-eletrico", "cidades"],
  queryFn: () => listListingCities(),
  staleTime: 30 * 60 * 1000,
});

const TITLE = "Comprar Carro Elétrico por Cidade no Brasil | VoltiCar";
const DESCRIPTION =
  "Veja carros elétricos e híbridos à venda por cidade: preço, quilometragem, fotos e contato direto com o vendedor na VoltiCar.";

export const Route = createFileRoute("/comprar-carro-eletrico/")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(citiesQuery);
  },
  head: () => {
    const url = "https://hub.volticar.com.br/comprar-carro-eletrico";
    return {
      meta: [
        { title: TITLE },
        { name: "description", content: DESCRIPTION },
        { property: "og:title", content: TITLE },
        { property: "og:description", content: DESCRIPTION },
        { property: "og:url", content: url },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: ComprarCarroEletricoIndex,
});

function ComprarCarroEletricoIndex() {
  const { data: cities } = useSuspenseQuery(citiesQuery);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-12 space-y-8">
      <nav aria-label="breadcrumb" className="text-xs text-muted-foreground">
        <Link to="/" className="hover:text-primary">Início</Link>
        <span className="mx-1">/</span>
        <Link to="/classificados" className="hover:text-primary">Classificados</Link>
        <span className="mx-1">/</span>
        <span>Comprar por cidade</span>
      </nav>

      <header className="space-y-3">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Comprar carro elétrico por cidade
        </h1>
        <p className="text-base md:text-lg text-muted-foreground">
          Escolha a sua região e veja os elétricos e híbridos anunciados na VoltiCar, com preço, quilometragem,
          fotos e contato direto com quem vende.
        </p>
      </header>

      {cities.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {cities.map((c) => (
            <li key={c.slug} className="rounded-lg border bg-card p-4">
              <Link
                to="/comprar-carro-eletrico/$cidade"
                params={{ cidade: c.slug }}
                className="font-semibold hover:text-primary block"
              >
                Carros elétricos em {c.name}
              </Link>
              <p className="text-xs text-muted-foreground mt-1">
                {c.count} {c.count === 1 ? "anúncio" : "anúncios"}
                {c.state ? ` · ${c.state}` : ""}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Nenhum anúncio disponível no momento. Veja{" "}
          <Link to="/classificados" className="underline hover:text-primary">todos os classificados</Link>.
        </p>
      )}

      <aside className="rounded-xl border p-5 md:p-6 space-y-3 bg-primary/5">
        <h2 className="text-lg font-semibold">Explore também</h2>
        <div className="grid gap-2 md:grid-cols-3 text-sm">
          <Link to="/classificados" className="underline hover:text-primary">Todos os classificados</Link>
          <Link to="/oficinas" className="underline hover:text-primary">Oficinas especializadas</Link>
          <Link to="/mapa-recarga" className="underline hover:text-primary">Mapa de recarga</Link>
        </div>
      </aside>
    </div>
  );
}
