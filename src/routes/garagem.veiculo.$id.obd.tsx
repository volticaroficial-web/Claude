import { createFileRoute } from "@tanstack/react-router";
import { ObdAccessGate } from "@/components/obd-access-gate";
import Page from "@/page-components/obd-pro";

export const Route = createFileRoute("/garagem/veiculo/$id/obd")({
  ssr: false,
  head: () => ({ meta: [{ title: "OBD Pro — VoltiCar" }] }),
  component: GatedPage,
});

function GatedPage() {
  return (
    <ObdAccessGate>
      <Page />
    </ObdAccessGate>
  );
}
