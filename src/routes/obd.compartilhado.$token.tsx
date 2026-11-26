import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/obd-shared-session";

export const Route = createFileRoute("/obd/compartilhado/$token")({
  ssr: false,
  head: () => ({ meta: [{ title: "Sessão OBD compartilhada — VoltiCar" }] }),
  component: Page,
});
