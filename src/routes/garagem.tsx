import { createFileRoute } from "@tanstack/react-router";
import { Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/garagem")({
  ssr: false,
  head: () => ({ meta: [{ title: "Minha Garagem — VoltiCar" }] }),
  component: () => <Outlet />,
});
