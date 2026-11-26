import { createFileRoute, redirect } from "@tanstack/react-router";

// Legacy alias — unified em /entrar. Preserva qualquer query (ex.: returnTo).
export const Route = createFileRoute("/login")({
  ssr: false,
  beforeLoad: ({ location }) => {
    throw redirect({ to: "/entrar", search: location.search as Record<string, unknown> });
  },
});
