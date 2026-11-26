import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import Market from "@/page-components/market";

export const Route = createFileRoute("/oficinas")({
  head: () => ({
    meta: [
      { title: "Oficina de Carro Elétrico e Híbrido perto de você — VoltiCar" },
      { name: "description", content: "Encontre oficina de carro elétrico e híbrido certificada perto de você. Mecânicos especializados em EV, bateria e diagnóstico." },
      { property: "og:title", content: "Oficina de Carro Elétrico e Híbrido — VoltiCar" },
      { property: "og:description", content: "Oficinas certificadas em veículos elétricos e híbridos perto de você. Agende revisão e diagnóstico com especialistas." },
      { property: "og:url", content: "https://hub.volticar.com.br/oficinas" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
      { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/oficinas" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Oficinas Especializadas em Carros Elétricos",
          url: "https://hub.volticar.com.br/oficinas",
          about: "Oficinas certificadas para veículos elétricos e híbridos no Brasil",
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
              name: "Qualquer mecânico pode fazer manutenção de carro elétrico?",
              acceptedAnswer: { "@type": "Answer", text: "Não. Veículos elétricos e híbridos operam em alta tensão (400V a 800V) e exigem mecânicos com certificação NR-10 SEP e treinamento específico do fabricante. Oficinas listadas na VoltiCar são certificadas para EV." },
            },
            {
              "@type": "Question",
              name: "Qual a diferença entre manutenção de carro elétrico e a combustão?",
              acceptedAnswer: { "@type": "Answer", text: "Carros elétricos não têm óleo de motor, filtros de combustível, velas ou correia dentada. A manutenção foca em bateria de tração, sistema de arrefecimento da bateria, freios regenerativos, redutor e software." },
            },
            {
              "@type": "Question",
              name: "De quanto em quanto tempo revisar um carro elétrico?",
              acceptedAnswer: { "@type": "Answer", text: "A maioria dos fabricantes recomenda revisão a cada 15.000 km ou 12 meses. A vida útil da bateria de tração é de 8 a 15 anos com uso normal, e a maioria oferece garantia de 8 anos ou 160.000 km." },
            },
            {
              "@type": "Question",
              name: "Como encontrar oficina de carro elétrico perto de mim?",
              acceptedAnswer: { "@type": "Answer", text: "Use o buscador da VoltiCar para localizar oficinas certificadas em EV e híbridos por cidade e estado no Brasil, com avaliações reais de outros donos." },
            },
          ],
        }),
      },
    ],
  }),
  component: OficinasRoute,
});

function OficinasRoute() {
  return (
    <>
      <Market />
      <section aria-label="Sobre oficinas de carro elétrico" className="sr-only">
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-6 text-sm md:text-base leading-relaxed text-foreground/90">
          <header className="space-y-2">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Oficina de carro elétrico e híbrido perto de você
            </h1>
            <p>
              A <strong>VoltiCar</strong> conecta donos de veículos elétricos e híbridos a
              oficinas certificadas em EV no Brasil inteiro — do <Link to="/mapa-recarga" className="underline hover:text-primary">mapa de recarga</Link>{" "}
              à revisão de bateria de tração, do diagnóstico OBD-II à instalação de carregadores residenciais.
            </p>
          </header>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Serviços especializados em veículos elétricos</h2>
            <p>
              Manutenção de carro elétrico exige mecânicos treinados em <strong>alta tensão (NR-10 SEP)</strong>.
              As oficinas listadas aqui atendem revisão programada, troca de fluido do redutor, freios regenerativos,
              sistema de arrefecimento da bateria, atualização de software (OTA), diagnóstico de módulos e reparo pós-colisão.
              Confira também nosso <Link to="/guia-recarga" className="underline hover:text-primary">guia completo de recarga</Link> para
              entender o consumo real do seu EV.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Como escolher uma oficina certificada em EV</h2>
            <p>
              Nem toda oficina mecânica está preparada para veículos elétricos. Antes de agendar, verifique se o local
              possui <strong>certificação NR-10 SEP</strong>, ferramentas isoladas para alta tensão, scanner compatível
              com o fabricante e experiência com bateria de tração. As oficinas verificadas na VoltiCar passaram por
              validação documental — filtre por <em>"Verificado"</em> na busca acima.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Perguntas frequentes</h2>
            <dl className="space-y-3">
              <div>
                <dt className="font-semibold">Qualquer mecânico pode fazer manutenção de carro elétrico?</dt>
                <dd>Não. É obrigatório treinamento em alta tensão (NR-10 SEP) e ferramental isolado específico.</dd>
              </div>
              <div>
                <dt className="font-semibold">De quanto em quanto tempo revisar um carro elétrico?</dt>
                <dd>Em média a cada 15.000 km ou 12 meses — depende do fabricante e do uso.</dd>
              </div>
              <div>
                <dt className="font-semibold">A bateria de tração tem garantia?</dt>
                <dd>Sim. A maioria dos fabricantes oferece 8 anos ou 160.000 km de garantia para a bateria.</dd>
              </div>
            </dl>
          </div>

          <nav aria-label="Explore a VoltiCar" className="pt-4 border-t">
            <h2 className="text-base font-semibold mb-3">Explore também</h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              <li><Link to="/mapa-recarga" className="underline hover:text-primary">Mapa de recarga</Link></li>
              <li><Link to="/classificados" className="underline hover:text-primary">Classificados de EV</Link></li>
              <li><Link to="/guia-recarga" className="underline hover:text-primary">Guia de recarga</Link></li>
              <li><Link to="/guia" className="underline hover:text-primary">Guia técnico VoltiCar</Link></li>
              <li><Link to="/cadastrar-oficina" className="underline hover:text-primary">Cadastrar minha oficina</Link></li>
              <li><Link to="/sobre" className="underline hover:text-primary">Sobre a VoltiCar</Link></li>
              <li><Link to="/apoiar" className="underline hover:text-primary">Apoiar o projeto</Link></li>
            </ul>
          </nav>

          <div className="space-y-3 pt-4 border-t">
            <h2 className="text-xl font-semibold">Aprenda mais no guia</h2>
            <ul className="grid gap-3 sm:grid-cols-2 not-prose">
              <li>
                <Link to="/guia/$slug" params={{ slug: "manutencao-carro-eletrico-o-que-muda" }} className="block rounded-lg border p-3 hover:border-primary">
                  <span className="block font-semibold text-sm">Manutenção de carro elétrico: o que muda</span>
                  <span className="block text-xs text-muted-foreground mt-1">Revisões, custos e o que sua oficina precisa ter.</span>
                </Link>
              </li>
              <li>
                <Link to="/guia/$slug" params={{ slug: "bateria-carro-eletrico-vida-util" }} className="block rounded-lg border p-3 hover:border-primary">
                  <span className="block font-semibold text-sm">Bateria de EV: vida útil e como preservar</span>
                  <span className="block text-xs text-muted-foreground mt-1">Garantias, SoH e boas práticas.</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
