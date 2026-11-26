// Cron: envia e-mail de boas-vindas D+0 para usuários criados nos
// últimos 60 minutos. Idempotente via email_send_log (label welcome_d0).
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/welcome-scan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { sendWelcomeEmail } = await import("@/lib/branded-notifications.server");
        const since = new Date(Date.now() - 65 * 60 * 1000).toISOString();
        const { data: users } = await supabaseAdmin
          .from("users").select("id, name, email, created_at")
          .gte("created_at", since).not("email", "is", null);
        let sent = 0, skipped = 0;
        for (const u of users || []) {
          const email = (u.email || "").trim().toLowerCase();
          if (!email) continue;
          // Idempotente contra QUALQUER boas-vindas já enviada: o cadastro
          // imediato usa o label "welcome" e este cron usa "welcome_d0".
          const { data: prev } = await supabaseAdmin.from("email_send_log")
            .select("id")
            .in("template_name", ["welcome", "welcome_d0"])
            .eq("recipient_email", email)
            .limit(1);
          if (prev && prev.length > 0) { skipped++; continue; }
          await sendWelcomeEmail({ to: email, name: u.name });
          sent++;
        }
        return Response.json({ ok: true, sent, skipped });
      },
      GET: async () => Response.json({ ok: true, hint: "POST to trigger welcome scan" }),
    },
  },
});