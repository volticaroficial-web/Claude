import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getModelPage } from "@/lib/programmatic-seo.functions";

const modelQuery = (marca: string, modelo: string) =>
  queryOptions({
    queryKey: ["seo", "model", marca, modelo],
    queryFn: () => getModelPage({ data: { marca, modelo } }),
    staleTime: 60 * 60 * 1000,
  });

function typeLabel(t: string | null): string {
  if (!t) return "elétrico";
  const v = t.toLowerCase();
  if (v === "bev" || v === "eletrico" || v === "elétrico") return "100% elétrico (BEV)";
  if (v === "phev") return "híbrido plug-in (PHEV)";
  if (v === "hev" || v === "hibrido" || v === "híbrido") return "híbrido (HEV)";
  return t;
}

export const Route = createFileRoute("/carro-eletrico/$marca/$modelo")({
  loader: async ({ params, context }) => {
    const data = await context.queryClient.ensureQueryData(modelQuery(params.marca, params.modelo));
    if (!data.brand || !data.model) throw notFound();
    return data;
  },
  head: ({ params, loaderData }) => {
    const url = `https://hub.volticar.com.br/carro-eletrico/${params.marca}/${params.modelo}`;
    const brandName = loaderData?.brand?.name ?? params.marca;
    const modelName = loaderData?.model?.name ?? params.modelo;
    const kind = loaderData?.model ? typeLabel(loaderData.model.type) : "elétrico";
    const fullName = modelName.toLowerCase().startsWith(String(brandName).toLowerCase()) ? modelName : `${brandName} ${modelName}`;
    const fullTitle = `${fullName}: Preço, Autonomia e Usados | VoltiCar`;
    const title = fullTitle.length <= 70 ? fullTitle : `${fullName}: Preço, Autonomia e Usados`.slice(0, 70);
    const description = `Quanto custa e quanto anda o ${fullName}, ${kind.replace(/ \(.*\)$/, "")}? Veja autonomia, recarga, oficinas especializadas e usados à venda com contato direto.`.slice(0, 160);
    const image = loaderData?.model?.image_url
      ? loaderData.model.image_url.startsWith("http")
        ? loaderData.model.image_url
        : `https://hub.volticar.com.br${loaderData.model.image_url}`
      : undefined;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "keywords", content: `${brandName} ${modelName}, ${modelName} elétrico, ${modelName} preço, ${modelName} autonomia, ${brandName} ${modelName} usado` },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "product" },
        { property: "og:locale", content: "pt_BR" },
        ...(image ? [{ property: "og:image", content: image } as const, { name: "twitter:image", content: image } as const] : []),
        { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "robots", content: loaderData?.model ? "index,follow" : "noindex" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: loaderData?.model
        ? [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "Product",
                name: `${brandName} ${modelName}`,
                brand: { "@type": "Brand", name: brandName },
                category: kind,
                url,
                ...(image ? { image } : {}),
              }),
            },
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Início", item: "https://hub.volticar.com.br/" },
                  { "@type": "ListItem", position: 2, name: "Carros elétricos", item: "https://hub.volticar.com.br/carro-eletrico" },
                  { "@type": "ListItem", position: 3, name: brandName, item: `https://hub.volticar.com.br/carro-eletrico/${params.marca}` },
                  { "@type": "ListItem", position: 4, name: modelName, item: url },
                ],
              }),
            },
          ]
        : [],
    };
  },
  notFoundComponent: () => (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold mb-2">Modelo não encontrado</h1>
      <p className="text-sm text-muted-foreground mb-6">
        Este modelo ainda não está catalogado. Explore todos os carros elétricos e híbridos disponíveis.
      </p>
      <Link to="/classificados" className="text-primary underline">Ver classificados</Link>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold mb-2">Ops, algo deu errado</h1>
      <p className="text-sm text-muted-foreground mb-4">{String((error as any)?.message ?? error)}</p>
      <button onClick={reset} className="text-primary underline">Tentar novamente</button>
    </div>
  ),
  component: ModelPage,
});

function ModelPage() {
  const { marca, modelo } = Route.useParams();
  const { data } = useSuspenseQuery(modelQuery(marca, modelo));
  const brand = data.brand!;
  const model = data.model!;
  const kind = typeLabel(model.type);
  const image = model.image_url ?? null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-12 space-y-8">
      <nav aria-label="breadcrumb" className="text-xs text-muted-foreground">
        <Link to="/" className="hover:text-primary">Início</Link>
        <span className="mx-1">/</span>
        <Link to="/classificados" className="hover:text-primary">Carros elétricos</Link>
        <span className="mx-1">/</span>
        <span>{brand.name}</span>
        <span className="mx-1">/</span>
        <span>{model.name}</span>
      </nav>

      <header className="grid gap-6 md:grid-cols-[1fr_auto] items-start">
        <div className="space-y-3">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
            {brand.name} {model.name}
          </h1>
          <p className="text-base md:text-lg text-muted-foreground">
            {brand.name} {model.name} é um carro <strong>{kind}</strong> disponível no Brasil.
            Encontre unidades usadas, oficinas especializadas e guias técnicos aqui na VoltiCar.
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2 py-1 rounded bg-primary/10 text-primary">{kind}</span>
            <span className="px-2 py-1 rounded bg-muted">Marca: {brand.name}</span>
          </div>
        </div>
        {image && (
          <img
            src={image}
            alt={`${brand.name} ${model.name} — carro ${kind}`}
            loading="eager"
            width={320}
            height={200}
            className="rounded-lg border max-w-[320px] w-full h-auto"
          />
        )}
      </header>

      <section className="rounded-xl border bg-muted/30 p-5 md:p-6 space-y-3">
        <h2 className="text-xl font-semibold">Sobre o {brand.name} {model.name}</h2>
        <p className="text-sm md:text-base leading-relaxed">
          O <strong>{brand.name} {model.name}</strong> é um veículo <strong>{kind}</strong>. Para decidir se
          é o modelo certo pra você, considere autonomia real, tipo de conector de recarga, custo de manutenção
          e disponibilidade de oficinas especializadas na sua cidade. Na VoltiCar reunimos essas informações
          em um único lugar.
        </p>
      </section>

      <section aria-label="Ações rápidas" className="grid gap-3 md:grid-cols-3">
        <Link to="/classificados" className="rounded-lg border p-4 hover:border-primary transition">
          <div className="font-semibold">Ver {model.name} à venda</div>
          <div className="text-xs text-muted-foreground mt-1">Unidades usadas na VoltiCar</div>
        </Link>
        <Link to="/oficinas" className="rounded-lg border p-4 hover:border-primary transition">
          <div className="font-semibold">Oficinas para {brand.name}</div>
          <div className="text-xs text-muted-foreground mt-1">Especializadas em EV/híbrido</div>
        </Link>
        <Link to="/mapa-recarga" className="rounded-lg border p-4 hover:border-primary transition">
          <div className="font-semibold">Onde recarregar</div>
          <div className="text-xs text-muted-foreground mt-1">Mapa completo de eletropostos</div>
        </Link>
      </section>

      <section aria-label="Guias relacionados">
        <h2 className="text-xl font-semibold mb-3">Guias que ajudam a decidir</h2>
        <ul className="grid gap-2 md:grid-cols-2 text-sm">
          <li><Link to="/guia/$slug" params={{ slug: "autonomia-real-carro-eletrico" }} className="underline hover:text-primary">Autonomia real de carros elétricos</Link></li>
          <li><Link to="/guia/$slug" params={{ slug: "saude-bateria-carro-eletrico" }} className="underline hover:text-primary">Como avaliar a saúde da bateria (SoH)</Link></li>
          <li><Link to="/guia/$slug" params={{ slug: "hibrido-vs-eletrico" }} className="underline hover:text-primary">Híbrido vs 100% elétrico</Link></li>
          <li><Link to="/guia/$slug" params={{ slug: "custo-recarga-carro-eletrico" }} className="underline hover:text-primary">Quanto custa recarregar</Link></li>
        </ul>
      </section>

      {data.siblingModels.length > 0 && (
        <section aria-label={`Outros modelos ${brand.name}`}>
          <h2 className="text-xl font-semibold mb-3">Outros modelos {brand.name}</h2>
          <ul className="grid gap-3 grid-cols-2 md:grid-cols-4">
            {data.siblingModels.map((s) => (
              <li key={s.slug}>
                <Link
                  to="/carro-eletrico/$marca/$modelo"
                  params={{ marca, modelo: s.slug }}
                  className="block rounded-lg border p-3 hover:border-primary transition text-sm"
                >
                  <div className="font-semibold">{s.name}</div>
                  <div className="text-xs text-muted-foreground">{typeLabel(s.type)}</div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Perguntas frequentes">
        <h2 className="text-xl font-semibold mb-4">Perguntas frequentes — {brand.name} {model.name}</h2>
        <dl className="space-y-4">
          <div>
            <dt className="font-semibold">O {brand.name} {model.name} é elétrico ou híbrido?</dt>
            <dd className="text-sm text-muted-foreground mt-1">É {kind}.</dd>
          </div>
          <div>
            <dt className="font-semibold">Onde encontrar oficinas para o {model.name}?</dt>
            <dd className="text-sm text-muted-foreground mt-1">
              Veja o diretório de <Link to="/oficinas" className="underline hover:text-primary">oficinas especializadas em EV/híbrido</Link>.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Como comprar um {model.name} usado?</dt>
            <dd className="text-sm text-muted-foreground mt-1">
              Acesse os <Link to="/classificados" className="underline hover:text-primary">classificados VoltiCar</Link>
              {" "}e leia o guia de <Link to="/guia/$slug" params={{ slug: "saude-bateria-carro-eletrico" }} className="underline hover:text-primary">saúde da bateria</Link>.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}