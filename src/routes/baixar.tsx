import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/baixar";

export const Route = createFileRoute("/baixar")({
  head: () => ({
    meta: [
      { title: "Baixar App VoltiCar — Android e iOS" },
      { name: "description", content: "Baixe grátis o app VoltiCar no Google Play: classificados de carros elétricos e híbridos, mapa de recarga, oficinas e garagem digital." },
      { property: "og:title", content: "Baixar App VoltiCar — Android e iOS" },
      { property: "og:description", content: "Baixe grátis o app VoltiCar no Google Play: classificados, recarga, oficinas e garagem digital." },
      { property: "og:url", content: "https://hub.volticar.com.br/baixar" },
      { property: "og:type", content: "website" },
      { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
      { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/baixar" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "VoltiCar",
          operatingSystem: "Android, iOS",
          applicationCategory: "AutomotiveApplication",
          description: "App VoltiCar: classificados de carros elétricos e híbridos, mapa de recarga, oficinas certificadas e garagem digital.",
          offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
        }),
      },
    ],
  }),
  component: Page,
});
