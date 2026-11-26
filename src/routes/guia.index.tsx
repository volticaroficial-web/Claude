import { createFileRoute, Link } from "@tanstack/react-router";
import { guides } from "@/content/guias";
import { Layout } from "@/components/layout";

export const Route = createFileRoute("/guia/")({
  head: () => ({
    meta: [
      { title: "Guia completo de carro elétrico e híbrido no Brasil | VoltiCar" },
      { name: "description", content: "Guias técnicos sobre carro elétrico e híbrido: autonomia real, recarga, bateria, manutenção, incentivos e viagens no Brasil." },
      { property: "og:title", content: "Guia de Carro Elétrico e Híbrido — VoltiCar" },
      { property: "og:description", content: "Conteúdo técnico e independente sobre EV e híbridos no Brasil: recarga, autonomia, custos e manutenção." },
      { property: "og:url", content: "https://hub.volticar.com.br/guia" },
      { property: "og:type", content: "website" },
      { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
      { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/guia" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Blog",
          name: "Guia VoltiCar",
          url: "https://hub.volticar.com.br/guia",
          about: "Carros elétricos e híbridos no Brasil",
          blogPost: guides.map((g) => ({
            "@type": "BlogPosting",
            headline: g.meta.title,
            url: `https://hub.volticar.com.br/guia/${g.meta.slug}`,
            datePublished: g.meta.publishedAt,
            dateModified: g.meta.updatedAt,
          })),
        }),
      },
    ],
  }),
  component: GuiaIndex,
});

function GuiaIndex() {
  const categorias = Array.from(new Set(guides.map((g) => g.meta.category)));

  return (
    <Layout>
      <div className="bg-background">
      <section className="border-b bg-muted/30">
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Guia VoltiCar</p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
            Guia de carro elétrico e híbrido no Brasil
          </h1>
          <p className="text-base md:text-lg text-foreground/80 max-w-3xl">
            Conteúdo técnico e independente sobre veículos elétricos e híbridos: autonomia real,
            recarga, bateria, manutenção, incentivos fiscais e planejamento de viagens no Brasil.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-10 space-y-8">
        <nav aria-label="Categorias" className="flex flex-wrap gap-2 text-sm">
          {categorias.map((c) => (
            <span key={c} className="rounded-full border px-3 py-1 bg-muted/40">{c}</span>
          ))}
        </nav>

        <ul className="grid gap-6 md:grid-cols-2">
          {guides.map(({ meta }) => (
            <li key={meta.slug} className="rounded-lg border p-5 hover:border-primary transition-colors">
              <p className="text-xs text-muted-foreground mb-1">{meta.category} · {meta.readingMinutes} min de leitura</p>
              <h2 className="text-lg font-semibold leading-snug mb-2">
                <Link
                  to="/guia/$slug"
                  params={{ slug: meta.slug }}
                  className="hover:text-primary"
                >
                  {meta.h1}
                </Link>
              </h2>
              <p className="text-sm text-foreground/80 leading-relaxed">{meta.description}</p>
            </li>
          ))}
        </ul>

        <nav aria-label="Explore a VoltiCar" className="sr-only">
          <h2 className="text-base font-semibold mb-3">Explore também</h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <li><Link to="/oficinas" className="underline hover:text-primary">Oficinas especializadas</Link></li>
            <li><Link to="/mapa-recarga" className="underline hover:text-primary">Mapa de recarga</Link></li>
            <li><Link to="/classificados" className="underline hover:text-primary">Classificados de EV</Link></li>
            <li><Link to="/guia-recarga" className="underline hover:text-primary">Guia de recarga</Link></li>
          </ul>
        </nav>
      </section>
      </div>
    </Layout>
  );
}