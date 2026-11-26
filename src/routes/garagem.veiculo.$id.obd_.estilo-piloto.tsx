import { createFileRoute } from "@tanstack/react-router";
import { ObdAccessGate } from "@/components/obd-access-gate";
import Page from "@/page-components/obd-style-pilot";

export const Route = createFileRoute("/garagem/veiculo/$id/obd_/estilo-piloto")({
  ssr: false,
  head: () => ({ meta: [{ title: "OBD — Piloto visual — VoltiCar" }] }),
  component: GatedPage,
});

function GatedPage() {
  return (
    <ObdAccessGate>
      <Page />
    </ObdAccessGate>
  );
}
