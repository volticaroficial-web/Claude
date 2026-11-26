import { createFileRoute } from "@tanstack/react-router";
import Page from "@/page-components/vehicle-central";

export const Route = createFileRoute("/garagem/veiculo/$id/")({
  ssr: false,
  component: Page,
});
