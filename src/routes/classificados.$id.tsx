import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import Page from "@/page-components/classificados-detail";
import { getListingSeo, type ListingSeo } from "@/lib/listing-seo.functions";

function priceBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
}

function buildTitle(l: ListingSeo) {
  const base = [l.marca, l.modelo].filter(Boolean).join(" ") || l.nome;
  const ano = l.ano ? ` ${l.ano}` : "";
  const local = l.cidade ? ` em ${l.cidade}${l.estado ? `/${l.estado}` : ""}` : "";
  const preco = typeof l.preco === "number" && l.preco > 0 ? ` por ${priceBRL(l.preco)}` : "";
  const full = `${base}${ano} à Venda${preco}${local} | VoltiCar`;
  if (full.length <= 70) return full;
  const noBrand = `${base}${ano} à Venda${preco}${local}`;
  return (noBrand.length <= 70 ? noBrand : `${base}${ano} à Venda${preco}`).slice(0, 70);
}

function buildDescription(l: ListingSeo) {
  const parts: string[] = [];
  const base = [l.marca, l.modelo, l.ano].filter(Boolean).join(" ") || l.nome;
  parts.push(base);
  if (l.sistema) parts.push(l.sistema);
  if (typeof l.quilometragem === "number") parts.push(`${l.quilometragem.toLocaleString("pt-BR")} km`);
  if (l.cor) parts.push(l.cor);
  if (l.cidade) parts.push(`${l.cidade}${l.estado ? `/${l.estado}` : ""}`);
  if (typeof l.preco === "number" && l.preco > 0) parts.push(priceBRL(l.preco));
  const head = parts.join(" · ");
  const tail = " Fotos, bateria e WhatsApp do vendedor.";
  const desc = head + "." + tail;
  return desc.length <= 160 ? desc : (head.slice(0, 158) + "…");
}

export const Route = createFileRoute("/classificados/$id")({
  loader: async ({ params }) => {
    try {
      return { listing: await getListingSeo({ data: { id: params.id } }) };
    } catch {
      return { listing: null as ListingSeo | null };
    }
  },
  head: ({ params, loaderData }) => {
    const url = `https://hub.volticar.com.br/classificados/${params.id}`;
    const l = loaderData?.listing ?? null;

    const title = l ? buildTitle(l) : `Anúncio #${params.id} — Carro Elétrico ou Híbrido à Venda | VoltiCar`;
    const description = l
      ? buildDescription(l)
      : `Anúncio ${params.id}: preço, quilometragem, autonomia, fotos e contato do vendedor de carro elétrico ou híbrido.`;

    const meta: Array<Record<string, string>> = [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:type", content: "product" },
    ];
    if (l?.thumbnail && l.thumbnail.startsWith("https://")) {
      meta.push({ property: "og:image", content: l.thumbnail });
      meta.push({ name: "twitter:image", content: l.thumbnail });
    }

    const jsonLd: Record<string, unknown> = l
      ? {
          "@context": "https://schema.org",
          "@type": "Vehicle",
          url,
          name: [l.marca, l.modelo, l.ano].filter(Boolean).join(" ") || l.nome,
          ...(l.marca ? { brand: { "@type": "Brand", name: l.marca } } : {}),
          ...(l.modelo ? { model: l.modelo } : {}),
          ...(l.ano ? { vehicleModelDate: String(l.ano) } : {}),
          ...(l.sistema ? { fuelType: l.sistema } : {}),
          ...(l.cambio ? { vehicleTransmission: l.cambio } : {}),
          ...(l.cor ? { color: l.cor } : {}),
          ...(typeof l.quilometragem === "number"
            ? { mileageFromOdometer: { "@type": "QuantitativeValue", value: l.quilometragem, unitCode: "KMT" } }
            : {}),
          ...(l.thumbnail ? { image: l.thumbnail } : {}),
          offers: {
            "@type": "Offer",
            url,
            availability: "https://schema.org/InStock",
            priceCurrency: "BRL",
            ...(typeof l.preco === "number" && l.preco > 0 ? { price: l.preco } : {}),
            ...(l.cidade
              ? { areaServed: { "@type": "City", name: l.cidade } }
              : {}),
          },
        }
      : {
          "@context": "https://schema.org",
          "@type": "Vehicle",
          url,
          name: `Carro elétrico ou híbrido à venda — Anúncio ${params.id}`,
          category: "Electric or Hybrid Vehicle",
          offers: { "@type": "Offer", url, availability: "https://schema.org/InStock", priceCurrency: "BRL" },
        };

    return {
      meta,
      links: [{ rel: "canonical", href: url }],
      scripts: [{ type: "application/ld+json", children: JSON.stringify(jsonLd) }],
    };
  },
  component: ClassificadoDetailRoute,
});

function ClassificadoDetailRoute() {
  const { id } = Route.useParams();
  return (
    <>
      <Page />
      <section aria-label="Sobre este classificado" className="sr-only">
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-6 text-sm md:text-base leading-relaxed text-foreground/90">
          <header className="space-y-2">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Anúncio #{id} — carro elétrico ou híbrido à venda
            </h1>
            <p>
              Confira os detalhes deste veículo elétrico ou híbrido anunciado na{" "}
              <strong>VoltiCar</strong>: fotos, preço, quilometragem, autonomia real e{" "}
              <Link to="/classificados" className="underline hover:text-primary">outros classificados</Link>{" "}
              de EV no Brasil.
            </p>
          </header>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Comprar carro elétrico com segurança</h2>
            <p>
              Antes de fechar negócio, valide a saúde da bateria (State of Health), histórico de recarga,
              revisões em <Link to="/oficinas" className="underline hover:text-primary">oficinas especializadas</Link>{" "}
              e recalls oficiais. Faça test-drive verificando autonomia real, freios regenerativos e sistemas ADAS.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Perguntas frequentes</h2>
            <dl className="space-y-3">
              <div>
                <dt className="font-semibold">Como avaliar a bateria de um carro elétrico usado?</dt>
                <dd>Peça um diagnóstico OBD em oficina especializada para medir o State of Health (SoH) real da bateria.</dd>
              </div>
              <div>
                <dt className="font-semibold">Carros elétricos usados perdem valor rápido?</dt>
                <dd>Depende do modelo e da bateria. EVs com garantia ativa e SoH acima de 90% mantêm bom valor.</dd>
              </div>
              <div>
                <dt className="font-semibold">Onde recarregar depois de comprar?</dt>
                <dd>Consulte o <Link to="/mapa-recarga" className="underline hover:text-primary">mapa de recarga</Link> com mais de 4.000 pontos no Brasil.</dd>
              </div>
            </dl>
          </div>

          <nav aria-label="Explore a VoltiCar" className="pt-4 border-t">
            <h2 className="text-base font-semibold mb-3">Explore também</h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              <li><Link to="/classificados" className="underline hover:text-primary">Todos os classificados</Link></li>
              <li><Link to="/oficinas" className="underline hover:text-primary">Oficinas especializadas</Link></li>
              <li><Link to="/mapa-recarga" className="underline hover:text-primary">Mapa de recarga</Link></li>
              <li><Link to="/guia-recarga" className="underline hover:text-primary">Guia de recarga</Link></li>
              <li><Link to="/sobre" className="underline hover:text-primary">Sobre a VoltiCar</Link></li>
            </ul>
          </nav>
        </div>
      </section>
    </>
  );
}
