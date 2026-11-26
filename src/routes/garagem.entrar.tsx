import { createFileRoute, redirect } from "@tanstack/react-router";

// Login único — redireciona para /entrar preservando returnTo/tab.
export const Route = createFileRoute("/garagem/entrar")({
  ssr: false,
  beforeLoad: ({ location }) => {
    const sp = new URLSearchParams(typeof location.search === "string" ? location.search : "");
    const tab = sp.get("tab");
    const returnTo = sp.get("returnTo") ?? sp.get("redirect") ?? "/garagem";
    const search: Record<string, string> = { returnTo };
    if (tab === "register") search.tab = "cadastrar";
    throw redirect({ to: "/entrar", search });
  },
});
