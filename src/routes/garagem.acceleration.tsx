import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/acceleration-test";

export const Route = createFileRoute("/garagem/acceleration")({
  ssr: false,
  head: () => ({ meta: [{ title: "Teste de Aceleração — VoltiCar" }] }),
  component: Page,
});
