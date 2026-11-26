import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/apoiar";

export const Route = createFileRoute("/apoiar")({
  head: () => ({
    meta: [
      { title: "Apoiar a VoltiCar via PIX — Ajude o Hub de Carros Elétricos" },
      { name: "description", content: "Apoie a VoltiCar via PIX e ajude a manter gratuito o hub brasileiro de carros elétricos: classificados, mapa de recarga, oficinas e comunidade." },
      { property: "og:title", content: "Apoiar a VoltiCar via PIX" },
      { property: "og:description", content: "Apoio via PIX de qualquer valor mantém o hub de carros elétricos gratuito e sem anúncios invasivos." },
      { property: "og:url", content: "https://hub.volticar.com.br/apoiar" },
      { property: "og:type", content: "website" },
      { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
      { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/apoiar" }],
  }),
  component: Page,
});
