import { createFileRoute } from "@tanstack/react-router";
import { ObdAccessGate } from "@/components/obd-access-gate";
import Page from "@/page-components/obd-alertas";

export const Route = createFileRoute("/garagem/veiculo/$id/obd_/alertas")({
  ssr: false,
  head: () => ({ meta: [{ title: "Alertas OBD — VoltiCar" }] }),
  component: GatedPage,
});

function GatedPage() {
  return (
    <ObdAccessGate>
      <Page />
    </ObdAccessGate>
  );
}
