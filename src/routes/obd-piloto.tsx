import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/obd-style-pilot";

export const Route = createFileRoute("/obd-piloto")({
  ssr: false,
  head: () => ({ meta: [{ title: "OBD — Piloto visual — VoltiCar" }] }),
  component: Page,
});
