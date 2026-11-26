import { createFileRoute } from "@tanstack/react-router";
import DebugPushPage from "@/page-components/debug-push";

export const Route = createFileRoute("/debug/push")({
  ssr: false,
  head: () => ({ meta: [{ title: "Diagnóstico Push — VoltiCar" }] }),
  component: DebugPushPage,
});
