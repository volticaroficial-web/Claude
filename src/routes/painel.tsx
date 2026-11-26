import { createFileRoute } from "@tanstack/react-router";
import Painel from "@/page-components/painel";

export const Route = createFileRoute("/painel")({
  ssr: false,
  head: () => ({ meta: [{ title: "Painel — VoltiCar" }] }),
  component: Painel,
});
