import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/adicionar-eletroposto";

export const Route = createFileRoute("/adicionar-eletroposto")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Adicionar Eletroposto — VoltiCar" },
      { name: "description", content: "Cadastre um novo ponto de recarga (eletroposto) no mapa colaborativo da VoltiCar. Ajude motoristas de carros elétricos a encontrar sua estação." },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/adicionar-eletroposto" }],
  }),
  component: Page,
});
