import { createFileRoute } from "@tanstack/react-router";
import RegisterWorkshop from "@/page-components/register-workshop";

export const Route = createFileRoute("/cadastrar-oficina")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Cadastrar oficina — VoltiCar" },
      { name: "description", content: "Cadastre sua oficina na maior plataforma de veículos elétricos do Brasil." },
    ],
  }),
  component: RegisterWorkshop,
});
