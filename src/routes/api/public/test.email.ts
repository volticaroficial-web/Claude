import { createFileRoute } from "@tanstack/react-router";

// Public test endpoint protected by SUPABASE_PUBLISHABLE_KEY header.
// Used internally to verify SMTP works without going through the UI.
export const Route = createFileRoute("/api/public/test/email")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        try {
          const body = await request.json().catch(() => ({} as any));
          const to = body?.to || process.env.SMTP_FROM || process.env.SMTP_USER;
          if (!to) return Response.json({ error: "Sem destinatário" }, { status: 400 });
          const { sendMail, welcomeTemplate } = await import("@/lib/email.server");
          const tpl = welcomeTemplate("Equipe VoltiCar");
          const info = await sendMail({ to, ...tpl });
          return Response.json({ ok: true, sentTo: to, messageId: (info as any)?.messageId });
        } catch (e: any) {
          return Response.json({ error: e?.message || "Falha", code: e?.code }, { status: 500 });
        }
      },
    },
  },
});
