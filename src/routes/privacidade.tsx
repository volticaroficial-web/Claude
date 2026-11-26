import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/privacidade";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de Privacidade — VoltiCar" },
      { name: "description", content: "Política de Privacidade da VoltiCar — como coletamos, usamos e protegemos seus dados, em conformidade com a LGPD." },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/privacidade" }],
  }),
  component: Page,
});
