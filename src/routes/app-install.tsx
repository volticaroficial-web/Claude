import { createFileRoute, redirect } from "@tanstack/react-router";
import Page from "@/page-components/app-install";
import { isNative } from "@/lib/native/platform";

export const Route = createFileRoute("/app-install")({
  head: () => ({ meta: [{ title: "Instalar App — VoltiCar" }] }),
  // Dentro do app nativo a página "Instalar" não faz sentido — manda pra home.
  beforeLoad: () => {
    if (isNative()) throw redirect({ to: "/" });
  },
  component: Page,
});
