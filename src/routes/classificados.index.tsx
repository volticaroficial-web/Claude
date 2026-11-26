import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import Page from "@/page-components/classificados";

export const Route = createFileRoute("/classificados/")({
  head: () => ({
    meta: [
      { title: "Carros Elétricos e Híbridos Usados à Venda | VoltiCar" },
      { name: "description", content: "Compare centenas de carros elétricos e híbridos usados no Brasil: preço, km, autonomia e saúde da bateria (SOH). Fale direto com o vendedor no WhatsApp." },
      { property: "og:title", content: "Carros Elétricos e Híbridos Usados à Venda | VoltiCar" },
      { property: "og:description", content: "Anúncios de carros elétricos e híbridos por todo o Brasil, com filtros por marca, cidade e autonomia." },
      { property: "og:url", content: "https://hub.volticar.com.br/classificados" },
      { property: "og:type", content: "website" },
      { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
      { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/classificados" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Classificados de Carros Elétricos e Híbridos",
          url: "https://hub.volticar.com.br/classificados",
          about: "Anúncios de carros elétricos e híbridos no Brasil",
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: "Como comprar um carro elétrico usado com segurança?",
              acceptedAnswer: { "@type": "Answer", text: "Antes de comprar, verifique o SOH (State of Health) da bateria — deve estar acima de 85% para carros com menos de 5 anos. Peça histórico de recargas rápidas e revisões em oficina certificada. A VoltiCar mostra esses dados quando disponíveis no anúncio." },
            },
            {
              "@type": "Question",
              name: "Vale a pena comprar carro híbrido ou 100% elétrico?",
              acceptedAnswer: { "@type": "Answer", text: "Híbrido é ideal para quem viaja bastante entre cidades sem infraestrutura de recarga. Elétrico puro compensa em rodagem urbana intensa (acima de 40 km/dia) e onde há eletropostos ou tomada em casa/trabalho." },
            },
            {
              "@type": "Question",
              name: "Como anunciar meu carro elétrico na VoltiCar?",
              acceptedAnswer: { "@type": "Answer", text: "Cadastre-se gratuitamente, adicione fotos, quilometragem, autonomia real medida e histórico de manutenção. Anúncios de particulares são gratuitos; revendas têm planos com destaque." },
            },
            {
              "@type": "Question",
              name: "Qual o carro elétrico mais barato do Brasil?",
              acceptedAnswer: { "@type": "Answer", text: "Os modelos de entrada partem de R$ 115.000 a R$ 160.000 novos. No mercado de usados é possível encontrar EVs a partir de R$ 80.000 nos classificados da VoltiCar." },
            },
          ],
        }),
      },
    ],
  }),
  component: ClassificadosRoute,
});

function ClassificadosRoute() {
  return (
    <>
      <Page />
      <section aria-label="Sobre os classificados" className="sr-only">
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-6 text-sm md:text-base leading-relaxed text-foreground/90">
          <header className="space-y-2">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Classificados de carros elétricos e híbridos no Brasil
            </h1>
            <p>
              Compre e venda <strong>carros elétricos e híbridos</strong> em todo o Brasil na
              <strong> VoltiCar</strong>. Cada anúncio mostra preço, quilometragem, autonomia
              real e, quando disponível, o <strong>SOH (State of Health)</strong> da bateria
              de tração. Confira também as{" "}
              <Link to="/oficinas" className="underline hover:text-primary">oficinas certificadas em EV</Link>{" "}
              e o <Link to="/mapa-recarga" className="underline hover:text-primary">mapa de eletropostos</Link>.
            </p>
          </header>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Como comprar um EV usado com segurança</h2>
            <p>
              Verifique o SOH da bateria (idealmente acima de 85% em carros com menos de 5 anos),
              o histórico de recargas rápidas e revisões em oficina certificada. Peça diagnóstico
              OBD-II e teste de autonomia real antes de fechar negócio.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Elétrico puro ou híbrido: qual escolher?</h2>
            <p>
              O <strong>elétrico puro (BEV)</strong> compensa em rodagem urbana intensa e quando
              há tomada em casa ou trabalho. Já o <strong>híbrido (HEV/PHEV)</strong> é ideal
              para quem viaja entre cidades sem infraestrutura de recarga rápida.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Perguntas frequentes</h2>
            <dl className="space-y-3">
              <div>
                <dt className="font-semibold">Quanto custa o EV mais barato do Brasil?</dt>
                <dd>Modelos de entrada partem de R$ 115.000 novos; usados a partir de R$ 80.000.</dd>
              </div>
              <div>
                <dt className="font-semibold">Anunciar é gratuito?</dt>
                <dd>Sim, para particulares. Revendas contam com planos de destaque.</dd>
              </div>
              <div>
                <dt className="font-semibold">A bateria de tração tem garantia?</dt>
                <dd>Em geral, 8 anos ou 160.000 km — verifique no anúncio.</dd>
              </div>
            </dl>
          </div>

          <nav aria-label="Explore a VoltiCar" className="pt-4 border-t">
            <h2 className="text-base font-semibold mb-3">Explore também</h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              <li><Link to="/oficinas" className="underline hover:text-primary">Oficinas de carro elétrico</Link></li>
              <li><Link to="/mapa-recarga" className="underline hover:text-primary">Mapa de recarga</Link></li>
              <li><Link to="/guia-recarga" className="underline hover:text-primary">Guia de recarga</Link></li>
              <li><Link to="/guia" className="underline hover:text-primary">Guia técnico VoltiCar</Link></li>
              <li><Link to="/sobre" className="underline hover:text-primary">Sobre a VoltiCar</Link></li>
              <li><Link to="/apoiar" className="underline hover:text-primary">Apoiar o projeto</Link></li>
              <li><Link to="/baixar" className="underline hover:text-primary">Baixar o app</Link></li>
            </ul>
          </nav>

          <div className="space-y-3 pt-4 border-t">
            <h2 className="text-xl font-semibold">Aprenda mais no guia</h2>
            <ul className="grid gap-3 sm:grid-cols-2 not-prose">
              <li>
                <Link to="/guia/$slug" params={{ slug: "carro-hibrido-vs-eletrico-brasil" }} className="block rounded-lg border p-3 hover:border-primary">
                  <span className="block font-semibold text-sm">Híbrido vs elétrico: qual vale mais a pena</span>
                  <span className="block text-xs text-muted-foreground mt-1">Comparativo objetivo por perfil de uso.</span>
                </Link>
              </li>
              <li>
                <Link to="/guia/$slug" params={{ slug: "bateria-carro-eletrico-vida-util" }} className="block rounded-lg border p-3 hover:border-primary">
                  <span className="block font-semibold text-sm">Bateria de EV usado: como medir a saúde</span>
                  <span className="block text-xs text-muted-foreground mt-1">SoH, laudo e o que exigir antes de comprar.</span>
                </Link>
              </li>
              <li>
                <Link to="/guia/$slug" params={{ slug: "autonomia-real-carro-eletrico-brasil" }} className="block rounded-lg border p-3 hover:border-primary">
                  <span className="block font-semibold text-sm">Autonomia real por modelo no Brasil</span>
                  <span className="block text-xs text-muted-foreground mt-1">Números práticos de rodovia e cidade.</span>
                </Link>
              </li>
              <li>
                <Link to="/guia/$slug" params={{ slug: "incentivos-fiscais-carro-eletrico-brasil" }} className="block rounded-lg border p-3 hover:border-primary">
                  <span className="block font-semibold text-sm">Incentivos fiscais para EV no Brasil</span>
                  <span className="block text-xs text-muted-foreground mt-1">IPVA, IPI e benefícios por estado.</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
