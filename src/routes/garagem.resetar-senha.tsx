import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/garagem-resetar-senha";

export const Route = createFileRoute("/garagem/resetar-senha")({
  ssr: false,
  head: () => ({ meta: [{ title: "Resetar senha — VoltiCar" }] }),
  component: Page,
});
