import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/meu-painel")({
  ssr: false,
  head: () => ({ meta: [{ title: "Meu Painel — VoltiCar" }] }),
  component: () => <Outlet />,
});
