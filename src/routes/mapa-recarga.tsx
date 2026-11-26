import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import Page from "@/page-components/mapa-recarga";

export const Route = createFileRoute("/mapa-recarga")({
  head: () => ({
    meta: [
      { title: "Mapa de Eletropostos e Recarga de Carro Elétrico — VoltiCar" },
      { name: "description", content: "Mapa de eletropostos e recarga de carro elétrico no Brasil: potência, conector, rede e status em tempo real." },
      { property: "og:title", content: "Mapa de Eletropostos — VoltiCar" },
      { property: "og:description", content: "Pontos de recarga de carros elétricos no Brasil. Mapa colaborativo com conector, potência e status." },
      { property: "og:url", content: "https://hub.volticar.com.br/mapa-recarga" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
      { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/mapa-recarga" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Mapa de Eletropostos no Brasil",
          url: "https://hub.volticar.com.br/mapa-recarga",
          about: "Pontos de recarga de carros elétricos no Brasil",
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
              name: "Onde encontro pontos de recarga para carro elétrico no Brasil?",
              acceptedAnswer: { "@type": "Answer", text: "No mapa colaborativo da VoltiCar você encontra eletropostos públicos em todo o Brasil, com filtros por potência, tipo de conector (CCS, CHAdeMO, Tipo 2) e status de funcionamento em tempo real." },
            },
            {
              "@type": "Question",
              name: "Quanto tempo demora para recarregar um carro elétrico?",
              acceptedAnswer: { "@type": "Answer", text: "Em um carregador rápido DC (50 kW ou mais), a recarga de 20% a 80% leva de 20 a 40 minutos. Em wallbox residencial AC (7 kW) leva de 6 a 10 horas para carga completa." },
            },
            {
              "@type": "Question",
              name: "Quanto custa recarregar um carro elétrico em posto público?",
              acceptedAnswer: { "@type": "Answer", text: "O preço varia entre R$ 1,50 e R$ 2,50 por kWh em eletropostos públicos rápidos no Brasil. Uma recarga completa custa entre R$ 60 e R$ 150 dependendo da bateria e da rede." },
            },
            {
              "@type": "Question",
              name: "Como cadastrar um novo eletroposto no mapa?",
              acceptedAnswer: { "@type": "Answer", text: "Qualquer usuário cadastrado pode sugerir novos pontos de recarga pelo app ou site VoltiCar. As sugestões passam por validação da comunidade antes de aparecer no mapa público." },
            },
          ],
        }),
      },
    ],
  }),
  component: MapaRecargaRoute,
});

function MapaRecargaRoute() {
  return (
    <>
      <Page />
      <section aria-label="Sobre o mapa de eletropostos" className="sr-only">
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-6 text-sm md:text-base leading-relaxed text-foreground/90">
          <header className="space-y-2">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Mapa de eletropostos e recarga de carro elétrico no Brasil
            </h1>
            <p>
              A <strong>VoltiCar</strong> mantém um mapa colaborativo com mais de 1.400 pontos
              de recarga públicos em todo o Brasil — filtre por potência, tipo de conector
              (CCS Combo 2, CHAdeMO, Tipo 2) e rede (EDP, Raízen, Shell Recharge, Zletric,
              Neocharge). Veja também nosso{" "}
              <Link to="/guia-recarga" className="underline hover:text-primary">guia completo de recarga</Link>{" "}
              e as <Link to="/oficinas" className="underline hover:text-primary">oficinas certificadas em EV</Link>.
            </p>
          </header>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Como usar o mapa de recarga</h2>
            <p>
              Toque em qualquer estação para ver conectores disponíveis, potência (kW), preço
              médio por kWh, horário de funcionamento e avaliações da comunidade. Rotas longas
              podem ser planejadas com o <strong>Planejador de Viagem</strong>, que sugere
              paradas em eletropostos rápidos ao longo do trajeto.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Tipos de recarga e conectores no Brasil</h2>
            <p>
              A recarga residencial em <strong>wallbox AC</strong> (3,7 a 22 kW) usa o conector
              Tipo 2 e leva de 6 a 10 horas. Já os <strong>eletropostos DC rápidos</strong>
              (50 a 350 kW) usam CCS Combo 2 e recarregam de 20% a 80% em 15 a 40 minutos.
              CHAdeMO ainda é encontrado para o Nissan Leaf.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Perguntas frequentes</h2>
            <dl className="space-y-3">
              <div>
                <dt className="font-semibold">Quanto custa recarregar em posto público?</dt>
                <dd>Entre R$ 1,50 e R$ 2,50 por kWh — uma carga completa custa R$ 60 a R$ 150.</dd>
              </div>
              <div>
                <dt className="font-semibold">Todos os carros elétricos usam o mesmo conector?</dt>
                <dd>No Brasil, o padrão é CCS Combo 2 para DC rápido e Tipo 2 para AC residencial.</dd>
              </div>
              <div>
                <dt className="font-semibold">Como cadastrar um novo eletroposto?</dt>
                <dd>Qualquer usuário pode sugerir pontos; a comunidade valida antes de publicar.</dd>
              </div>
            </dl>
          </div>

          <nav aria-label="Explore a VoltiCar" className="pt-4 border-t">
            <h2 className="text-base font-semibold mb-3">Explore também</h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              <li><Link to="/oficinas" className="underline hover:text-primary">Oficinas de carro elétrico</Link></li>
              <li><Link to="/classificados" className="underline hover:text-primary">Classificados de EV</Link></li>
              <li><Link to="/guia-recarga" className="underline hover:text-primary">Guia de recarga</Link></li>
              <li><Link to="/guia" className="underline hover:text-primary">Guia técnico VoltiCar</Link></li>
              <li><Link to="/adicionar-eletroposto" className="underline hover:text-primary">Cadastrar eletroposto</Link></li>
              <li><Link to="/sobre" className="underline hover:text-primary">Sobre a VoltiCar</Link></li>
              <li><Link to="/apoiar" className="underline hover:text-primary">Apoiar o projeto</Link></li>
            </ul>
          </nav>

          <div className="space-y-3 pt-4 border-t">
            <h2 className="text-xl font-semibold">Aprenda mais no guia</h2>
            <ul className="grid gap-3 sm:grid-cols-2 not-prose">
              <li>
                <Link to="/guia/$slug" params={{ slug: "ccs2-vs-chademo-conector-carro-eletrico" }} className="block rounded-lg border p-3 hover:border-primary">
                  <span className="block font-semibold text-sm">CCS2 vs CHAdeMO: qual conector do seu EV</span>
                  <span className="block text-xs text-muted-foreground mt-1">Padrões, adaptadores e compatibilidade.</span>
                </Link>
              </li>
              <li>
                <Link to="/guia/$slug" params={{ slug: "como-planejar-viagem-carro-eletrico" }} className="block rounded-lg border p-3 hover:border-primary">
                  <span className="block font-semibold text-sm">Como planejar viagem longa de EV no Brasil</span>
                  <span className="block text-xs text-muted-foreground mt-1">Estratégia 20-80 e corredores elétricos.</span>
                </Link>
              </li>
              <li>
                <Link to="/guia/$slug" params={{ slug: "custo-recarga-carro-eletrico-conta-luz" }} className="block rounded-lg border p-3 hover:border-primary">
                  <span className="block font-semibold text-sm">Quanto custa recarregar em casa e em rodovia</span>
                  <span className="block text-xs text-muted-foreground mt-1">Cálculo real por tarifa e comparação com gasolina.</span>
                </Link>
              </li>
              <li>
                <Link to="/guia/$slug" params={{ slug: "wallbox-carregador-residencial-instalacao" }} className="block rounded-lg border p-3 hover:border-primary">
                  <span className="block font-semibold text-sm">Wallbox residencial: como instalar em casa</span>
                  <span className="block text-xs text-muted-foreground mt-1">Potência, disjuntor e NR-10.</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
