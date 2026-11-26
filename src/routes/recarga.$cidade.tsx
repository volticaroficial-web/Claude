import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getCityStations, findCityBySlug } from "@/lib/programmatic-seo.functions";
import { Button } from "@/components/ui/button";
import { MapPin } from "lucide-react";

const RIO_CONTENT = {
  title: "Eletropostos no Rio de Janeiro: Onde Recarregar | VoltiCar",
  description: "Encontre pontos de recarga no Rio de Janeiro/RJ. Consulte endereços, potência e conectores quando informados e abra o mapa de eletropostos da VoltiCar.",
  faq: [
    {
      question: "Onde recarregar um carro elétrico no Rio de Janeiro?",
      answer: "Consulte os eletropostos cadastrados nesta lista e abra o perfil de cada ponto para conferir as informações disponíveis. Para explorar outras localidades, acesse o mapa de recarga da VoltiCar.",
    },
    {
      question: "Quanto custa recarregar no Rio de Janeiro?",
      answer: "Esta lista não apresenta tarifas de recarga. Confirme o preço e as condições de cobrança com o operador do eletroposto antes de iniciar a recarga.",
    },
    {
      question: "Como saber se o carregador é compatível com meu carro?",
      answer: "Compare o conector informado no cadastro com o manual do seu veículo. Se o conector ou a potência não estiverem informados, confirme esses dados com o operador antes de sair.",
    },
    {
      question: "Os carregadores estão livres e funcionando agora?",
      answer: "A presença de um ponto na lista não confirma disponibilidade nem funcionamento em tempo real. Confirme o horário, as regras de acesso e a situação do carregador com o operador.",
    },
  ],
};

const cityQuery = (slug: string) =>
  queryOptions({
    queryKey: ["seo", "recarga", slug],
    queryFn: () => getCityStations({ data: { slug } }),
    staleTime: 60 * 60 * 1000,
  });

export const Route = createFileRoute("/recarga/$cidade")({
  loader: async ({ params, context }) => {
    const city = findCityBySlug(params.cidade);
    if (!city) throw notFound();
    await context.queryClient.ensureQueryData(cityQuery(params.cidade));
    return { city };
  },
  head: ({ params, loaderData }) => {
    const url = `https://hub.volticar.com.br/recarga/${params.cidade}`;
    const city = loaderData?.city;
    const cityName = city?.name ?? params.cidade;
    const uf = city?.state ?? "BR";
    const isRio = params.cidade === "rio-de-janeiro";
    const title = isRio ? RIO_CONTENT.title : `Recarga de carro elétrico em ${cityName} (${uf}) — Eletropostos | VoltiCar`;
    const description = isRio ? RIO_CONTENT.description : `Mapa e lista atualizada de eletropostos em ${cityName} (${uf}): potência (kW), conectores CCS2/CHAdeMO/Tipo 2, preço e avaliações reais na VoltiCar.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "keywords", content: `recarga carro elétrico ${cityName}, eletroposto ${cityName}, posto de recarga ${cityName} ${uf}, carregador rápido ${cityName}` },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "website" },
        { property: "og:locale", content: "pt_BR" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "robots", content: loaderData?.city ? "index,follow" : "noindex" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: loaderData?.city
        ? [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "ItemList",
                name: `Eletropostos em ${cityName}`,
                url,
                itemListOrder: "https://schema.org/ItemListOrderDescending",
              }),
            },
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Início", item: "https://hub.volticar.com.br/" },
                  { "@type": "ListItem", position: 2, name: "Recarga", item: "https://hub.volticar.com.br/mapa-recarga" },
                  { "@type": "ListItem", position: 3, name: cityName, item: url },
                ],
              }),
            },
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: isRio ? RIO_CONTENT.faq.map(({ question, answer }) => ({
                  "@type": "Question",
                  name: question,
                  acceptedAnswer: { "@type": "Answer", text: answer },
                })) : [
                  {
                    "@type": "Question",
                    name: `Onde encontrar eletropostos em ${cityName}?`,
                    acceptedAnswer: { "@type": "Answer", text: `Em ${cityName} há eletropostos em shoppings, postos de combustível, estacionamentos e concessionárias. Confira a lista atualizada com localização, potência e conectores na VoltiCar.` },
                  },
                  {
                    "@type": "Question",
                    name: `Quanto custa recarregar um carro elétrico em ${cityName}?`,
                    acceptedAnswer: { "@type": "Answer", text: `Em ${cityName} o preço varia por operadora: recargas AC (7-22 kW) tendem a ser mais baratas, e ultrarrápidas (150 kW+) custam mais por kWh. Cada eletroposto mostra a tarifa na VoltiCar.` },
                  },
                  {
                    "@type": "Question",
                    name: `Quais conectores estão disponíveis em ${cityName}?`,
                    acceptedAnswer: { "@type": "Answer", text: `A maioria dos eletropostos em ${cityName} usa CCS2 (DC rápida) e Tipo 2 (AC). Alguns pontos ainda oferecem CHAdeMO para modelos como o Nissan Leaf.` },
                  },
                ],
              }),
            },
          ]
        : [],
    };
  },
  notFoundComponent: NotFoundCity,
  errorComponent: ({ error, reset }) => (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold mb-2">Ops, algo deu errado</h1>
      <p className="text-sm text-muted-foreground mb-4">{String((error as any)?.message ?? error)}</p>
      <button onClick={reset} className="text-primary underline">Tentar novamente</button>
    </div>
  ),
  component: RecargaCidadePage,
});

function NotFoundCity() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold mb-2">Cidade ainda não disponível</h1>
      <p className="text-sm text-muted-foreground mb-6">
        Ainda não temos página dedicada para essa cidade. Veja o mapa completo com todos os eletropostos do Brasil.
      </p>
      <Link to="/mapa-recarga" className="text-primary underline">Abrir o mapa de recarga</Link>
    </div>
  );
}

function RecargaCidadePage() {
  const { cidade } = Route.useParams();
  const { data } = useSuspenseQuery(cityQuery(cidade));
  const city = data.city;
  if (!city) return <NotFoundCity />;
  const cityName = city.name;
  const isRio = cidade === "rio-de-janeiro";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-12 space-y-8">
      <nav aria-label="breadcrumb" className="text-xs text-muted-foreground">
        <Link to="/" className="hover:text-primary">Início</Link>
        <span className="mx-1">/</span>
        <Link to="/mapa-recarga" className="hover:text-primary">Recarga</Link>
        <span className="mx-1">/</span>
        <span>{cityName}</span>
      </nav>

      <header className="space-y-3">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          {isRio ? "Eletropostos no Rio de Janeiro: onde recarregar" : `Recarga de carro elétrico em ${cityName} (${city.state})`}
        </h1>
        <p className="text-base md:text-lg text-muted-foreground">
          {isRio
            ? "Encontre pontos de recarga cadastrados no Rio de Janeiro/RJ. Consulte os endereços e compare potência e conectores quando essas informações estiverem disponíveis."
            : data.total > 0
            ? `${data.total} eletropostos mapeados em ${cityName}, ${city.stateName}${data.fastCount > 0 ? ` — ${data.fastCount} com recarga rápida (50 kW+)` : ""}. Confira potência, conectores CCS2/CHAdeMO/Tipo 2, preço e avaliações reais da comunidade VoltiCar.`
            : `Ainda estamos mapeando os eletropostos de ${cityName}. Enquanto isso, explore o mapa completo do Brasil.`}
        </p>
        {isRio && (
          <div className="space-y-3">
            <Button asChild>
              <Link to="/mapa-recarga"><MapPin aria-hidden="true" />Abrir mapa de recarga</Link>
            </Button>
            <p className="text-sm text-muted-foreground">
              Confirme com o operador as tarifas, o horário e as condições de acesso antes de sair. Os cadastros não indicam disponibilidade em tempo real.
            </p>
          </div>
        )}
      </header>

      {data.stations.length > 0 && (
        <section aria-label={`Lista de eletropostos em ${cityName}`}>
          <h2 className="text-xl md:text-2xl font-semibold mb-4">Eletropostos em {cityName}</h2>
          {isRio && (
            <p className="text-sm text-muted-foreground mb-4">
              {data.stations.length} {data.stations.length === 1 ? "ponto cadastrado nesta lista" : "pontos cadastrados nesta lista"}. Dados não informados aparecem como indisponíveis; a lista não representa necessariamente todos os eletropostos da cidade.
            </p>
          )}
          <ul className="grid gap-3 md:grid-cols-2">
            {data.stations.map((s) => (
              <li key={s.id} className="rounded-lg border bg-card p-4">
                <Link
                  to="/eletroposto/$slug"
                  params={{ slug: s.slug }}
                  className="font-semibold hover:text-primary block"
                >
                  {s.name || "Eletroposto"}
                </Link>
                {s.address && <p className="text-xs text-muted-foreground mt-1">{s.address}</p>}
                {isRio && !s.address && <p className="text-xs text-muted-foreground mt-1">Endereço não informado</p>}
                {isRio && s.network && <p className="text-xs text-muted-foreground mt-1">Rede: {s.network}</p>}
                <div className="flex flex-wrap gap-2 mt-2 text-xs">
                  {s.power_kw != null && (
                    <span className="px-2 py-0.5 rounded bg-primary/10 text-primary">{s.power_kw} kW</span>
                  )}
                  {s.connector_type && (
                    <span className="px-2 py-0.5 rounded bg-muted">{s.connector_type}</span>
                  )}
                  {isRio && s.power_kw == null && <span className="text-muted-foreground">Potência não informada</span>}
                  {isRio && !s.connector_type && <span className="text-muted-foreground">Conector não informado</span>}
                  {s.is_verified && (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">Verificado</span>
                  )}
                  {s.rating_avg != null && s.rating_count ? (
                    <span className="text-muted-foreground">★ {s.rating_avg.toFixed(1)} ({s.rating_count})</span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isRio && data.stations.length === 0 && (
        <p className="text-muted-foreground">Nenhum eletroposto disponível nesta lista no momento. Consulte o mapa de recarga para explorar os pontos cadastrados.</p>
      )}

      <section aria-label="Guia rápido de recarga" className={isRio ? "border-t pt-6 space-y-4" : "rounded-xl border bg-muted/30 p-5 md:p-6 space-y-4"}>
        <h2 className="text-xl font-semibold">{isRio ? "Antes de ir ao eletroposto" : `Como funciona a recarga em ${cityName}`}</h2>
        {isRio ? (
          <ul className="list-disc pl-5 space-y-2 text-sm md:text-base leading-relaxed">
            <li>Confira o endereço e confirme se o local permite o acesso ao seu veículo.</li>
            <li>Compare o conector cadastrado com o indicado no manual do carro.</li>
            <li>Confirme com o operador o horário, a tarifa e a forma de iniciar e pagar pela recarga.</li>
            <li>Não considere a potência cadastrada como garantia de tempo de recarga ou de potência entregue ao veículo.</li>
          </ul>
        ) : <p className="text-sm md:text-base leading-relaxed">
          Em {cityName}, você encontra eletropostos <strong>AC (7-22 kW)</strong> — típicos de shoppings e restaurantes,
          ideais para recargas longas — e <strong>DC rápidos (50-350 kW)</strong>, para reabastecer 80% da bateria em
          20 a 40 minutos. Antes de sair, confira o conector do seu veículo: <strong>CCS2</strong> (padrão da maioria dos EVs novos),
          <strong> CHAdeMO</strong> (Nissan Leaf antigo) ou <strong>Tipo 2</strong> (AC).
        </p>}
        <p className="text-sm md:text-base leading-relaxed">
          Precisa planejar uma viagem saindo de {cityName}? Use o{" "}
          <Link to="/mapa-recarga" className="underline hover:text-primary">mapa completo de recarga</Link>{" "}
          e o guia de{" "}
          <Link to="/guia/$slug" params={{ slug: "planejar-viagem-carro-eletrico" }} className="underline hover:text-primary">
            como planejar viagens de carro elétrico
          </Link>.
        </p>
      </section>

      <section aria-label="Perguntas frequentes">
        <h2 className="text-xl font-semibold mb-4">Perguntas frequentes sobre recarga em {cityName}</h2>
        {isRio ? (
          <dl className="space-y-4">
            {RIO_CONTENT.faq.map(({ question, answer }) => (
              <div key={question}>
                <dt className="font-semibold">{question}</dt>
                <dd className="text-sm text-muted-foreground mt-1">{answer}</dd>
              </div>
            ))}
          </dl>
        ) : <dl className="space-y-4">
          <div>
            <dt className="font-semibold">Onde encontrar eletropostos em {cityName}?</dt>
            <dd className="text-sm text-muted-foreground mt-1">
              Em shoppings, postos de combustível com estações DC, estacionamentos públicos e concessionárias. Todos aparecem no mapa acima com localização em tempo real.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Quanto custa recarregar em {cityName}?</dt>
            <dd className="text-sm text-muted-foreground mt-1">
              Depende do operador: AC costuma variar de R$ 1,20 a R$ 2,20/kWh; DC rápido de R$ 2,00 a R$ 3,50/kWh. Alguns pontos são gratuitos para clientes. Cada eletroposto mostra a tarifa no perfil.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Qual conector meu carro usa?</dt>
            <dd className="text-sm text-muted-foreground mt-1">
              A maioria dos elétricos vendidos no Brasil hoje usa <strong>CCS2</strong>. Veja o{" "}
              <Link to="/guia/$slug" params={{ slug: "conectores-carro-eletrico-brasil" }} className="underline hover:text-primary">
                guia completo de conectores
              </Link>.
            </dd>
          </div>
        </dl>}
      </section>

      <aside className={isRio ? "border-t pt-6 space-y-3" : "rounded-xl border p-5 md:p-6 space-y-3 bg-primary/5"}>
        <h2 className="text-lg font-semibold">Serviços em {cityName}</h2>
        <div className="grid gap-2 md:grid-cols-3 text-sm">
          <Link to="/oficinas" className="underline hover:text-primary">Oficinas para EV/híbrido</Link>
          <Link to="/classificados" className="underline hover:text-primary">Elétricos usados à venda</Link>
          <Link to="/mapa-recarga" className="underline hover:text-primary">Mapa completo de recarga</Link>
        </div>
      </aside>
    </div>
  );
}