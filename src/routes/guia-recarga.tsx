import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/guia-recarga";

export const Route = createFileRoute("/guia-recarga")({
  head: () => {
    const url = "https://hub.volticar.com.br/guia-recarga";
    const title = "Guia Completo: Como Carregar seu Carro Elétrico (Residencial vs Eletroposto) — VoltiCar";
    const description = "Guia completo de recarga de carro elétrico no Brasil: diferenças entre wallbox residencial e eletroposto público, tipos de conector (CCS, CHAdeMO, Tipo 2), potência, tempo e custo por kWh.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "article" },
        { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
        { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: "Guia Completo: Como Carregar seu Carro Elétrico (Residencial vs Eletroposto)",
            description,
            url,
            about: ["eletroposto", "carregador carro elétrico", "recarga veicular", "wallbox"],
            author: { "@type": "Organization", name: "VoltiCar" },
            publisher: { "@type": "Organization", name: "VoltiCar", logo: { "@type": "ImageObject", url: "https://hub.volticar.com.br/favicon.png" } },
          }),
        },
      ],
    };
  },
  component: Page,
});