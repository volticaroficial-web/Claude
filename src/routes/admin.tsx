import { createFileRoute } from "@tanstack/react-router";
import Admin from "@/page-components/admin";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({ meta: [{ title: "Administração — VoltiCar" }] }),
  component: Admin,
});
