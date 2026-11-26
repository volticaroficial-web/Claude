import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/garagem/veiculo/$id")({
  ssr: false,
  head: () => ({ meta: [{ title: "Central do Veículo — VoltiCar" }] }),
  component: () => <Outlet />,
});
