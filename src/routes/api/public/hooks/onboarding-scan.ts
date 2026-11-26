// Cron diário: envia e-mails de onboarding D+3 e D+7 para novos usuários.
// Idempotente: usa email_send_log (label onboarding_d3 / onboarding_d7)
// para evitar reenvio ao mesmo destinatário.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/onboarding-scan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { sendOnboardingD3Email, sendOnboardingD7Email } = await import(
          "@/lib/branded-notifications.server"
        );

        const now = new Date();
        const windows = [
          { days: 3, label: "onboarding_d3", send: sendOnboardingD3Email },
          { days: 7, label: "onboarding_d7", send: sendOnboardingD7Email },
        ];

        let sent = 0, skipped = 0;

        for (const w of windows) {
          const start = new Date(now); start.setUTCDate(now.getUTCDate() - w.days); start.setUTCHours(0, 0, 0, 0);
          const end = new Date(start); end.setUTCHours(23, 59, 59, 999);

          const { data: users, error } = await supabaseAdmin
            .from("users")
            .select("id, name, email, created_at")
            .gte("created_at", start.toISOString())
            .lte("created_at", end.toISOString())
            .not("email", "is", null);
          if (error) continue;

          for (const u of users || []) {
            const email = (u.email || "").trim().toLowerCase();
            if (!email) continue;

            // Idempotência: já enviamos esse label para esse e-mail?
            const { data: prev } = await supabaseAdmin
              .from("email_send_log")
              .select("id")
              .eq("template_name", w.label)
              .eq("recipient_email", email)
              .limit(1);
            if (prev && prev.length > 0) { skipped++; continue; }

            await w.send({ to: email, name: u.name });
            sent++;
          }
        }

        return Response.json({ ok: true, sent, skipped });
      },
      GET: async () => Response.json({ ok: true, hint: "POST to trigger onboarding scan" }),
    },
  },
});
