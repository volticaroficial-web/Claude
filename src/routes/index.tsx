import { createFileRoute } from "@tanstack/react-router";
import Home from "@/page-components/home";

const TITLE = "Carros Elétricos no Brasil: Classificados e Recarga | VoltiCar";
const DESCRIPTION =
  "Compre e anuncie carros elétricos e híbridos, encontre eletropostos e oficinas especializadas e cuide do seu EV na garagem digital.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: "https://hub.volticar.com.br/" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:updated_time", content: "2026-09-17T00:00:00Z" },
      { name: "article:modified_time", content: "2026-09-17T00:00:00Z" },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/" }],
  }),
  component: Home,
});
