import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/favoritos";

export const Route = createFileRoute("/favoritos")({
  ssr: false,
  head: () => ({ meta: [{ title: "Meus Favoritos — VoltiCar" }] }),
  component: Page,
});
