import { createFileRoute } from "@tanstack/react-router";
import { ObdAccessGate } from "@/components/obd-access-gate";
import Page from "@/page-components/obd-lab-stimulus";

export const Route = createFileRoute("/garagem/veiculo/$id/obd_/laboratorio/estimulos")({
  ssr: false,
  head: () => ({ meta: [{ title: "Laboratório · Estímulos — VoltiCar" }] }),
  component: GatedPage,
});

function GatedPage() {
  return (
    <ObdAccessGate>
      <Page />
    </ObdAccessGate>
  );
}
