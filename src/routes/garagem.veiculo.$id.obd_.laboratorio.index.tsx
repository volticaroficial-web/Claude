import { createFileRoute } from "@tanstack/react-router";
import { ObdAccessGate } from "@/components/obd-access-gate";
import Page from "@/page-components/obd-lab";

export const Route = createFileRoute("/garagem/veiculo/$id/obd_/laboratorio/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Laboratório OBD — VoltiCar" }] }),
  component: GatedPage,
});

function GatedPage() {
  return (
    <ObdAccessGate>
      <Page />
    </ObdAccessGate>
  );
}
