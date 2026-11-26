import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/garage";

export const Route = createFileRoute("/garagem/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Minha Garagem — VoltiCar" }] }),
  component: Page,
});