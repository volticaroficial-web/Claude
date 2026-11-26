import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/vehicle-report-status";

export const Route = createFileRoute("/garagem/relatorio/$id")({
  ssr: false,
  head: () => ({ meta: [{ title: "Relatório — VoltiCar" }] }),
  component: Page,
});
