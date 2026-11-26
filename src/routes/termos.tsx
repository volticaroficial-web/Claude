import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/termos";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de Uso — VoltiCar" },
      { name: "description", content: "Termos de Uso da plataforma VoltiCar: regras de cadastro, anúncios de veículos, responsabilidades e contato." },
    ],
    links: [{ rel: "canonical", href: "https://hub.volticar.com.br/termos" }],
  }),
  component: Page,
});
