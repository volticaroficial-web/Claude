import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/obd-live-viewer";

export const Route = createFileRoute("/obd/ao-vivo/$token")({
  ssr: false,
  head: () => ({ meta: [{ title: "Leitura OBD ao vivo — VoltiCar" }] }),
  component: Page,
});