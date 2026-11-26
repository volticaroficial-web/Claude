import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import WorkshopProfile from "@/page-components/workshop-profile";

export const Route = createFileRoute("/oficina/$slug")({
  head: ({ params }) => {
    const url = `https://hub.volticar.com.br/oficina/${params.slug}`;
    const readable = params.slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      meta: [
        { title: `${readable} — Oficina de Carros Elétricos e Híbridos | VoltiCar` },
        { name: "description", content: `${readable}: oficina especializada em carros elétricos e híbridos. Serviços, avaliações e contato na VoltiCar.` },
        { property: "og:title", content: `${readable} — Oficina de Carros Elétricos | VoltiCar` },
        { property: "og:description", content: `Perfil da oficina ${readable} na VoltiCar: serviços para carros elétricos e híbridos, avaliações e orçamentos.` },
        { property: "og:url", content: url },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary_large_image" },
        { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
        { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "AutoRepair",
            url,
            name: readable,
            areaServed: "BR",
            serviceType: [
              "Manutenção de carros elétricos",
              "Manutenção de veículos híbridos",
              "Diagnóstico OBD",
            ],
          }),
        },
      ],
    };
  },
  component: OficinaSlugRoute,
});

function OficinaSlugRoute() {
  const { slug } = Route.useParams();
  const readable = slug.replace(/-/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase());
  return (
    <>
      <WorkshopProfile />
      <section aria-label={`Sobre a oficina ${readable}`} className="sr-only">
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-6 text-sm md:text-base leading-relaxed text-foreground/90">
          <header className="space-y-2">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              {readable} — oficina de carro elétrico e híbrido
            </h1>
            <p>
              Perfil da oficina <strong>{readable}</strong> na <strong>VoltiCar</strong>: serviços
              especializados em <Link to="/oficinas" className="underline hover:text-primary">manutenção de veículos elétricos</Link>{" "}
              e híbridos, diagnóstico OBD-II, revisão de bateria de tração e freios regenerativos.
            </p>
          </header>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Serviços oferecidos</h2>
            <p>
              Revisão programada, troca de fluido do redutor, freios regenerativos, arrefecimento
              da bateria HV, atualização de software (OTA), scanner do fabricante e reparo pós-colisão.
              Mecânicos com certificação <strong>NR-10 SEP</strong> para trabalho em alta tensão.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Perguntas frequentes</h2>
            <dl className="space-y-3">
              <div>
                <dt className="font-semibold">Como agendar orçamento com {readable}?</dt>
                <dd>Use o botão de contato acima ou envie mensagem direta pela VoltiCar.</dd>
              </div>
              <div>
                <dt className="font-semibold">A oficina atende meu modelo de carro elétrico?</dt>
                <dd>Confira os serviços listados no perfil ou pergunte diretamente pelo chat.</dd>
              </div>
              <div>
                <dt className="font-semibold">Quanto custa revisar um carro elétrico?</dt>
                <dd>Depende do modelo e do plano do fabricante — solicite orçamento pela plataforma.</dd>
              </div>
            </dl>
          </div>

          <nav aria-label="Explore a VoltiCar" className="pt-4 border-t">
            <h2 className="text-base font-semibold mb-3">Explore também</h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              <li><Link to="/oficinas" className="underline hover:text-primary">Todas as oficinas</Link></li>
              <li><Link to="/mapa-recarga" className="underline hover:text-primary">Mapa de recarga</Link></li>
              <li><Link to="/classificados" className="underline hover:text-primary">Classificados de EV</Link></li>
              <li><Link to="/guia-recarga" className="underline hover:text-primary">Guia de recarga</Link></li>
              <li><Link to="/cadastrar-oficina" className="underline hover:text-primary">Cadastrar minha oficina</Link></li>
            </ul>
          </nav>
        </div>
      </section>
    </>
  );
}
