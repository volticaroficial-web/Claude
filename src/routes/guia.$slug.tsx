import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { getGuideBySlug, getRelatedGuides } from "@/content/guias";
import { Layout } from "@/components/layout";

export const Route = createFileRoute("/guia/$slug")({
  loader: ({ params }) => {
    const guide = getGuideBySlug(params.slug);
    if (!guide) throw notFound();
    return { meta: guide.meta };
  },
  head: ({ params, loaderData }) => {
    const url = `https://hub.volticar.com.br/guia/${params.slug}`;
    if (!loaderData) {
      return {
        meta: [
          { title: "Guia não encontrado — VoltiCar" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const m = loaderData.meta;
    return {
      meta: [
        { title: `${m.title} | VoltiCar` },
        { name: "description", content: m.description },
        { name: "keywords", content: m.keywords.join(", ") },
        { property: "og:title", content: m.title },
        { property: "og:description", content: m.description },
        { property: "og:url", content: url },
        { property: "og:type", content: "article" },
        { property: "article:published_time", content: `${m.publishedAt}T00:00:00Z` },
        { property: "article:modified_time", content: `${m.updatedAt}T00:00:00Z` },
        { property: "article:section", content: m.category },
        { property: "og:updated_time", content: `${m.updatedAt}T00:00:00Z` },
        { name: "article:modified_time", content: `${m.updatedAt}T00:00:00Z` },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: m.title,
            description: m.description,
            datePublished: m.publishedAt,
            dateModified: m.updatedAt,
            author: { "@type": "Organization", name: "VoltiCar" },
            publisher: {
              "@type": "Organization",
              name: "VoltiCar",
              url: "https://hub.volticar.com.br",
            },
            mainEntityOfPage: url,
            articleSection: m.category,
            keywords: m.keywords.join(", "),
          }),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Início", item: "https://hub.volticar.com.br" },
              { "@type": "ListItem", position: 2, name: "Guia", item: "https://hub.volticar.com.br/guia" },
              { "@type": "ListItem", position: 3, name: m.h1, item: url },
            ],
          }),
        },
      ],
    };
  },
  component: GuiaArticleRoute,
  notFoundComponent: GuiaNotFound,
  errorComponent: ({ error }) => (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-2xl font-bold mb-2">Não foi possível carregar o guia</h1>
      <p className="text-sm text-muted-foreground">{String((error as any)?.message ?? error)}</p>
      <Link to="/guia" className="mt-4 inline-block underline">Voltar ao índice</Link>
    </div>
  ),
});

function GuiaArticleRoute() {
  const { slug } = Route.useParams();
  const guide = getGuideBySlug(slug);
  if (!guide) return <GuiaNotFound />;
  const { meta, Component } = guide;
  const related = getRelatedGuides(slug, 3);

  return (
    <Layout>
      <div className="bg-background">
      <article className="mx-auto max-w-3xl px-4 py-10">
        <nav aria-label="Trilha" className="text-xs text-muted-foreground mb-4">
          <Link to="/" className="hover:text-primary">Início</Link>
          {" › "}
          <Link to="/guia" className="hover:text-primary">Guia</Link>
          {" › "}
          <span>{meta.h1}</span>
        </nav>

        <header className="space-y-3 mb-8">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            {meta.category} · {meta.readingMinutes} min de leitura
          </p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{meta.h1}</h1>
          <p className="text-base text-muted-foreground">
            Publicado em {formatDate(meta.publishedAt)}
            {meta.updatedAt !== meta.publishedAt && ` · Atualizado em ${formatDate(meta.updatedAt)}`}
          </p>
        </header>

        <div className="prose prose-neutral dark:prose-invert max-w-none prose-headings:font-semibold prose-h2:mt-8 prose-h2:text-2xl prose-h3:mt-6 prose-h3:text-xl prose-p:leading-relaxed prose-li:leading-relaxed prose-a:underline prose-a:decoration-primary/40 hover:prose-a:decoration-primary prose-dt:font-semibold prose-dt:mt-3">
          <Component />
        </div>
      </article>

      {related.length > 0 && (
        <section aria-label="Guias relacionados" className="border-t bg-muted/30">
          <div className="mx-auto max-w-3xl px-4 py-10">
            <h2 className="text-xl font-semibold mb-4">Leia também</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {related.map((g) => (
                <li key={g.meta.slug} className="rounded-lg border p-4 hover:border-primary transition-colors">
                  <p className="text-xs text-muted-foreground mb-1">{g.meta.category}</p>
                  <Link
                    to="/guia/$slug"
                    params={{ slug: g.meta.slug }}
                    className="font-semibold hover:text-primary leading-snug"
                  >
                    {g.meta.h1}
                  </Link>
                </li>
              ))}
            </ul>

            <nav aria-label="Explore a VoltiCar" className="sr-only">
              <h2 className="text-base font-semibold mb-3">Explore a VoltiCar</h2>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <li><Link to="/oficinas" className="underline hover:text-primary">Oficinas especializadas</Link></li>
                <li><Link to="/mapa-recarga" className="underline hover:text-primary">Mapa de recarga</Link></li>
                <li><Link to="/classificados" className="underline hover:text-primary">Classificados de EV</Link></li>
                <li><Link to="/guia" className="underline hover:text-primary">Todos os guias</Link></li>
              </ul>
            </nav>
          </div>
        </section>
      )}
      </div>
    </Layout>
  );
}

function GuiaNotFound() {
  return (
    <Layout>
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Guia não encontrado</h1>
        <p className="text-muted-foreground">O artigo que você procura não existe ou foi movido.</p>
        <Link to="/guia" className="inline-block underline">Ver todos os guias</Link>
      </div>
    </Layout>
  );
}

function formatDate(iso: string): string {
  try {
    return new Date(`${iso}T00:00:00Z`).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return iso;
  }
}