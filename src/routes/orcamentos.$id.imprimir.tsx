import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/quote-print";

export const Route = createFileRoute("/orcamentos/$id/imprimir")({
  ssr: false,
  head: () => ({ meta: [{ title: "Orçamento — VoltiCar" }] }),
  component: Page,
});
