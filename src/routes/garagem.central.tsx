import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/vehicle-central";

export const Route = createFileRoute("/garagem/central")({
  ssr: false,
  head: () => ({ meta: [{ title: "Central do Veículo — VoltiCar" }] }),
  component: Page,
});
