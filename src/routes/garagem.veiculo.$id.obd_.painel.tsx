import { createFileRoute } from "@tanstack/react-router";
import { ObdAccessGate } from "@/components/obd-access-gate";
import Page from "@/page-components/obd-painel";

export const Route = createFileRoute("/garagem/veiculo/$id/obd_/painel")({
  ssr: false,
  head: () => ({ meta: [{ title: "Meu Painel OBD — VoltiCar" }] }),
  component: GatedPage,
});

function GatedPage() {
  return (
    <ObdAccessGate>
      <Page />
    </ObdAccessGate>
  );
}
