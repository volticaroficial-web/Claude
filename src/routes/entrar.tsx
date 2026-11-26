import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/entrar";

export const Route = createFileRoute("/entrar")({
  ssr: false,
  head: () => ({ meta: [{ title: "Entrar — VoltiCar" }] }),
  component: Page,
});
