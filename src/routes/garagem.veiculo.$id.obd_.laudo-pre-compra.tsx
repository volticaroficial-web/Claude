import { createFileRoute } from "@tanstack/react-router";
import { ObdAccessGate } from "@/components/obd-access-gate";
import Page from "@/page-components/obd-pre-purchase";

export const Route = createFileRoute("/garagem/veiculo/$id/obd_/laudo-pre-compra")({
  ssr: false,
  head: () => ({ meta: [{ title: "Laudo pré-compra — VoltiCar" }] }),
  component: GatedPage,
});

function GatedPage() {
  return (
    <ObdAccessGate>
      <Page />
    </ObdAccessGate>
  );
}
