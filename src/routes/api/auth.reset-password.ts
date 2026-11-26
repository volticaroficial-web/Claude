import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/auth/reset-password")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Frontend posts the new password AFTER the recovery link has set the
        // browser session (via Supabase magic link redirect). We require the
        // user's bearer token and update via the admin API.
        const { getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const u = await getAuthUserFromRequest(request);
        if (!u) return Response.json({ error: "Sessão de recuperação inválida ou expirada" }, { status: 401 });
        const { password } = (await request.json().catch(() => ({}))) as { password?: string };
        if (!password || password.length < 8) return Response.json({ error: "Senha mínima de 8 caracteres" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await (supabaseAdmin.auth as any).admin.updateUserById(u.id, { password });
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json({ ok: true });
      },
    },
  },
});
