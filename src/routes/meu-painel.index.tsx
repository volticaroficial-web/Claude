import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/meu-painel";

export const Route = createFileRoute("/meu-painel/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Meu Painel — VoltiCar" }] }),
  component: Page,
});