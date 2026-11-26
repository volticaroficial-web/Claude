import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getCityListings } from "@/lib/listing-seo.functions";

const cityQuery = (cidade: string) =>
  queryOptions({
    queryKey: ["seo", "comprar-carro-eletrico", cidade],
    queryFn: () => getCityListings({ data: { cidade } }),
    staleTime: 15 * 60 * 1000,
  });

function priceBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
}

function titleCase(slug: string) {
  return slug
    .split("-")
    .map((p) => (p.length <= 2 ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
}

export const Route = createFileRoute("/comprar-carro-eletrico/$cidade")({
  loader: async ({ params, context }) => {
    const data = await context.queryClient.ensureQueryData(cityQuery(params.cidade));
    return { cityName: data.cityName, total: data.total, minPrice: data.minPrice, state: data.state };
  },
  head: ({ params, loaderData }) => {
    const url = `https://hub.volticar.com.br/comprar-carro-eletrico/${params.cidade}`;
    const cityName = loaderData?.cityName ?? titleCase(params.cidade);
    const uf = loaderData?.state ? `/${loaderData.state}` : "";
    const total = loaderData?.total ?? 0;
    const title = (
      total > 1
        ? `Carro Elétrico Usado em ${cityName}${uf}: ${total} Ofertas | VoltiCar`
        : `Carro Elétrico e Híbrido Usado em ${cityName}${uf} | VoltiCar`
    ).slice(0, 70);
    const description = (
      total > 0
        ? `Compare ${total} ${total === 1 ? "elétrico ou híbrido à venda" : "elétricos e híbridos à venda"} em ${cityName}${uf}${
            loaderData?.minPrice ? ` a partir de ${priceBRL(loaderData.minPrice)}` : ""
          }. Fotos, km, bateria e WhatsApp do vendedor.`
        : `Procurando carro elétrico ou híbrido usado em ${cityName}${uf}? Compare preço, km e bateria e fale direto com o vendedor no WhatsApp.`
    ).slice(0, 155);

    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "robots", content: total > 0 ? "index,follow" : "noindex,follow" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts:
        total > 0
          ? [
              {
                type: "application/ld+json",
                children: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "BreadcrumbList",
                  itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Início", item: "https://hub.volticar.com.br/" },
                    { "@type": "ListItem", position: 2, name: "Comprar carro elétrico", item: "https://hub.volticar.com.br/comprar-carro-eletrico" },
                    { "@type": "ListItem", position: 3, name: cityName, item: url },
                  ],
                }),
              },
            ]
          : [],
    };
  },
  component: ComprarCarroEletricoCidade,
});

function ComprarCarroEletricoCidade() {
  const { cidade } = Route.useParams();
  const { data } = useSuspenseQuery(cityQuery(cidade));
  const cityName = data.cityName ?? titleCase(cidade);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-12 space-y-8">
      <nav aria-label="breadcrumb" className="text-xs text-muted-foreground">
        <Link to="/" className="hover:text-primary">Início</Link>
        <span className="mx-1">/</span>
        <Link to="/comprar-carro-eletrico" className="hover:text-primary">Comprar por cidade</Link>
        <span className="mx-1">/</span>
        <span>{cityName}</span>
      </nav>

      <header className="space-y-3">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Carros elétricos à venda em {cityName}
          {data.state ? ` (${data.state})` : ""}
        </h1>
        <p className="text-base md:text-lg text-muted-foreground">
          {data.total > 0
            ? `${data.total} ${data.total === 1 ? "anúncio" : "anúncios"} de elétricos e híbridos em ${cityName}${
                data.minPrice ? ` a partir de ${priceBRL(data.minPrice)}` : ""
              }. Preço, quilometragem, fotos e contato direto com o vendedor na VoltiCar.`
            : `Ainda não há anúncios ativos em ${cityName}. Veja todos os classificados do Brasil ou anuncie o seu veículo gratuitamente.`}
        </p>
      </header>

      {data.listings.length > 0 && (
        <section aria-label={`Anúncios em ${cityName}`}>
          <ul className="grid gap-3 md:grid-cols-2">
            {data.listings.map((l) => (
              <li key={l.id} className="rounded-lg border bg-card overflow-hidden">
                <Link to="/classificados/$id" params={{ id: String(l.id) }} className="flex gap-3">
                  {l.thumbnail ? (
                    <img
                      src={l.thumbnail}
                      alt={`${[l.marca, l.modelo, l.ano].filter(Boolean).join(" ") || l.nome} à venda em ${cityName}`}
                      loading="lazy"
                      width={128}
                      height={96}
                      className="h-24 w-32 flex-shrink-0 object-cover"
                    />
                  ) : null}
                  <div className="py-3 pr-3 min-w-0">
                    <p className="font-semibold truncate hover:text-primary">
                      {[l.marca, l.modelo].filter(Boolean).join(" ") || l.nome}
                      {l.ano ? ` ${l.ano}` : ""}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {l.sistema && <span className="px-2 py-0.5 rounded bg-muted">{l.sistema}</span>}
                      {typeof l.quilometragem === "number" && (
                        <span>{l.quilometragem.toLocaleString("pt-BR")} km</span>
                      )}
                    </div>
                    {typeof l.preco === "number" && l.preco > 0 && (
                      <p className="mt-1 text-sm font-bold text-primary">{priceBRL(l.preco)}</p>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.brands.length > 0 && (
        <section aria-label={`Marcas disponíveis em ${cityName}`} className="rounded-xl border bg-muted/30 p-5 md:p-6 space-y-3">
          <h2 className="text-xl font-semibold">Marcas anunciadas em {cityName}</h2>
          <p className="text-sm md:text-base leading-relaxed">{data.brands.join(" · ")}</p>
        </section>
      )}

      <section aria-label="Perguntas frequentes">
        <h2 className="text-xl font-semibold mb-4">Dúvidas ao comprar um elétrico em {cityName}</h2>
        <dl className="space-y-4">
          <div>
            <dt className="font-semibold">Como avaliar a bateria antes de comprar?</dt>
            <dd className="text-sm text-muted-foreground mt-1">
              Peça um diagnóstico OBD em uma{" "}
              <Link to="/oficinas" className="underline hover:text-primary">oficina especializada</Link>{" "}
              para medir a saúde real da bateria (SoH) e verificar recalls pendentes.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Onde vou recarregar em {cityName}?</dt>
            <dd className="text-sm text-muted-foreground mt-1">
              Consulte os pontos da região no{" "}
              <Link to="/mapa-recarga" className="underline hover:text-primary">mapa de recarga</Link>{" "}
              antes de fechar negócio.
            </dd>
          </div>
        </dl>
      </section>

      <aside className="rounded-xl border p-5 md:p-6 space-y-3 bg-primary/5">
        <h2 className="text-lg font-semibold">Explore também</h2>
        <div className="grid gap-2 md:grid-cols-3 text-sm">
          <Link to="/classificados" className="underline hover:text-primary">Todos os classificados</Link>
          <Link to="/comprar-carro-eletrico" className="underline hover:text-primary">Outras cidades</Link>
          <Link to="/carro-eletrico" className="underline hover:text-primary">Modelos elétricos no Brasil</Link>
        </div>
      </aside>
    </div>
  );
}
