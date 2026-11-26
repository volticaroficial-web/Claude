import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/garagem/veiculo/$id/obd_/laboratorio")({
  ssr: false,
  head: () => ({ meta: [{ title: "Laboratório OBD — VoltiCar" }] }),
  component: () => <Outlet />,
});
