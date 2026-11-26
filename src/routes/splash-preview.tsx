import { createFileRoute } from "@tanstack/react-router";
import SplashPreview from "@/page-components/splash-preview";

export const Route = createFileRoute("/splash-preview")({
  ssr: false,
  head: () => ({ meta: [{ title: "Splash Preview — VoltiCar" }] }),
  component: SplashPreview,
});
