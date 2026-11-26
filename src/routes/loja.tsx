import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/loja-volticar";

export const Route = createFileRoute("/loja")({
  head: () => ({
    meta: [
      { title: "Loja de Peças e Acessórios para Carros Elétricos — VoltiCar" },
      { name: "description", content: "Loja VoltiCar: peças, acessórios, carregadores e pneus para carros elétricos e híbridos. Curadoria exclusiva para veículos eletrificados no Brasil." },
      { property: "og:title", content: "Loja de Peças e Acessórios para Carros Elétricos — VoltiCar" },
      { property: "og:description", content: "Peças, acessórios e carregadores para carros elétricos e híbridos, com curadoria para veículos eletrificados." },
      { property: "og:url", content: "https://hub.volticar.com.br/loja" },
      { property: "og:type", content: "website" },
      { property: "og:updated_time", content: "2026-07-23T00:00:00Z" },
      { name: "article:modified_time", content: "2026-07-23T00:00:00Z" },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/loja" }],
  }),
  component: Page,
});
