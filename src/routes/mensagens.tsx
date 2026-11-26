import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/mensagens";

export const Route = createFileRoute("/mensagens")({
  ssr: false,
  head: () => ({ meta: [{ title: "Mensagens — VoltiCar" }] }),
  component: Page,
});
