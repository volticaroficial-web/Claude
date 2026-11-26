import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import Page from "@/page-components/eletroposto-detail";

export const Route = createFileRoute("/eletroposto/$slug")({
  head: ({ params }) => {
    const url = `https://hub.volticar.com.br/eletroposto/${params.slug}`;
    const readable = params.slug.replace(/-/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase());
    return {
      meta: [
        { title: `${readable} — Eletroposto de Recarga de Carro Elétrico | VoltiCar` },
        { name: "description", content: `${readable}: localização, conectores, potência, avaliações e status em tempo real do eletroposto na VoltiCar.` },
        { property: "og:title", content: `${readable} — Eletroposto | VoltiCar` },
        { property: "og:description", content: `Ponto de recarga ${readable}: conectores, potência e avaliações reais na VoltiCar.` },
        { property: "og:url", content: url },
        { property: "og:type", content: "place" },
        { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
        { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "EVChargingStation",
            url,
            name: readable,
            areaServed: "BR",
          }),
        },
      ],
    };
  },
  component: EletropostoRoute,
});

function EletropostoRoute() {
  const { slug } = Route.useParams();
  const readable = slug.replace(/-/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase());
  return (
    <>
      <Page />
      <section aria-label={`Sobre o eletroposto ${readable}`} className="sr-only">
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-6 text-sm md:text-base leading-relaxed text-foreground/90">
          <header className="space-y-2">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              {readable} — eletroposto de recarga de carro elétrico
            </h1>
            <p>
              Detalhes do eletroposto <strong>{readable}</strong> na <strong>VoltiCar</strong>:
              tipo de conector, potência (kW), horário de funcionamento, avaliações reais e
              status em tempo real. Veja também o{" "}
              <Link to="/mapa-recarga" className="underline hover:text-primary">mapa completo de recarga</Link>{" "}
              com mais de 4.000 pontos no Brasil.
            </p>
          </header>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Conectores e potência de recarga</h2>
            <p>
              No Brasil os eletropostos usam principalmente <strong>CCS2</strong> (padrão europeu adotado
              pela maioria dos EVs novos), <strong>CHAdeMO</strong> (comum em Nissan Leaf antigos) e{" "}
              <strong>Tipo 2 (AC)</strong> para recarga lenta. Potências variam de 7 kW (residencial) a
              350 kW (ultrarrápido).
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Perguntas frequentes</h2>
            <dl className="space-y-3">
              <div>
                <dt className="font-semibold">Este eletroposto atende meu carro elétrico?</dt>
                <dd>Verifique o tipo de conector do seu veículo (CCS2, CHAdeMO ou Tipo 2) e compare com os disponíveis no ponto.</dd>
              </div>
              <div>
                <dt className="font-semibold">Quanto tempo leva para recarregar?</dt>
                <dd>Em ultrarrápidos (150 kW+), 20 a 40 minutos até 80%. Em AC 7-22 kW, de 4 a 8 horas.</dd>
              </div>
              <div>
                <dt className="font-semibold">Como pagar a recarga?</dt>
                <dd>Depende do operador. Muitos usam app próprio, cartão RFID ou PIX direto no ponto.</dd>
              </div>
            </dl>
          </div>

          <nav aria-label="Explore a VoltiCar" className="pt-4 border-t">
            <h2 className="text-base font-semibold mb-3">Explore também</h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              <li><Link to="/mapa-recarga" className="underline hover:text-primary">Mapa de recarga</Link></li>
              <li><Link to="/guia-recarga" className="underline hover:text-primary">Guia de recarga</Link></li>
              <li><Link to="/oficinas" className="underline hover:text-primary">Oficinas especializadas</Link></li>
              <li><Link to="/classificados" className="underline hover:text-primary">Classificados de EV</Link></li>
              <li><Link to="/adicionar-eletroposto" className="underline hover:text-primary">Cadastrar eletroposto</Link></li>
            </ul>
          </nav>
        </div>
      </section>
    </>
  );
}
