import { createFileRoute } from "@tanstack/react-router";
import { ObdAccessGate } from "@/components/obd-access-gate";
import Page from "@/page-components/obd-mostradores";

export const Route = createFileRoute("/garagem/veiculo/$id/obd_/mostradores")({
  ssr: false,
  head: () => ({ meta: [{ title: "Mostradores OBD — VoltiCar" }] }),
  component: GatedPage,
});

function GatedPage() {
  return (
    <ObdAccessGate>
      <Page />
    </ObdAccessGate>
  );
}
