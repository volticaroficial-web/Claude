import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/community";
import { Layout } from "@/components/layout";

export const Route = createFileRoute("/comunidade")({
  head: () => ({
    meta: [
      { title: "Comunidade de Carros Elétricos e Híbridos — VoltiCar" },
      { name: "description", content: "Comunidade brasileira de motoristas de carros elétricos e híbridos. Compartilhe experiências de autonomia, recarga e manutenção com outros donos." },
      { property: "og:title", content: "Comunidade de Carros Elétricos e Híbridos — VoltiCar" },
      { property: "og:description", content: "Motoristas EV e híbridos do Brasil trocam experiências sobre autonomia, recarga e manutenção." },
      { property: "og:url", content: "https://hub.volticar.com.br/comunidade" },
      { property: "og:type", content: "website" },
      { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
      { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/comunidade" }],
  }),
  component: () => <Layout><Page /></Layout>,
});
