import { createFileRoute, redirect } from "@tanstack/react-router";

// Login único — redireciona para /entrar preservando returnTo.
export const Route = createFileRoute("/recarga/entrar")({
  ssr: false,
  beforeLoad: ({ location }) => {
    const sp = new URLSearchParams(typeof location.search === "string" ? location.search : "");
    const tab = sp.get("tab");
    const returnTo = sp.get("returnTo") ?? sp.get("redirect") ?? "/adicionar-eletroposto";
    const search: Record<string, string> = { returnTo };
    if (tab === "register") search.tab = "cadastrar";
    throw redirect({ to: "/entrar", search });
  },
});
