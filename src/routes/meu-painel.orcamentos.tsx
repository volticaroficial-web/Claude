import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/meus-orcamentos";

export const Route = createFileRoute("/meu-painel/orcamentos")({
  ssr: false,
  head: () => ({ meta: [{ title: "Meus Orçamentos — VoltiCar" }] }),
  component: Page,
});
