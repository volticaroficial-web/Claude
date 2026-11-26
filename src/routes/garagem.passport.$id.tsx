import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/vehicle-passport";

export const Route = createFileRoute("/garagem/passport/$id")({
  ssr: false,
  head: () => ({ meta: [{ title: "Passaporte do Veículo — VoltiCar" }] }),
  component: Page,
});
