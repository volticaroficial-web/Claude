import { createFileRoute } from "@tanstack/react-router";
import Dashboard from "@/page-components/dashboard";

export const Route = createFileRoute("/dashboard")({
  ssr: false,
  head: () => ({ meta: [{ title: "Dashboard — VoltiCar" }] }),
  component: Dashboard,
});
