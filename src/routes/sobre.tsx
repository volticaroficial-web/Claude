import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/sobre";

export const Route = createFileRoute("/sobre")({
  head: () => ({
    meta: [
      { title: "Sobre a VoltiCar — Plataforma de Mobilidade Elétrica" },
      { name: "description", content: "Conheça a VoltiCar, plataforma brasileira de mobilidade elétrica, e as fontes de dados do mapa de recarga, incluindo a atribuição ao Open Charge Map." },
      { property: "og:title", content: "Sobre a VoltiCar" },
      { property: "og:description", content: "Plataforma brasileira de mobilidade elétrica: classificados, oficinas e mapa colaborativo de recarga." },
      { property: "og:url", content: "https://hub.volticar.com.br/sobre" },
      { property: "og:type", content: "website" },
      { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
      { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/sobre" }],
  }),
  component: Page,
});
