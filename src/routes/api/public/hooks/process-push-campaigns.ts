/**
 * Cron route: processa campanhas de push agendadas.
 * Chamada pelo pg_cron a cada 1 minuto.
 * URL pública: /api/public/hooks/process-push-campaigns
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/process-push-campaigns")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { dispatchCampaign } = await import("@/lib/push-dispatch.server");
        const now = new Date().toISOString();
        const { data: due, error } = await supabaseAdmin
          .from("push_campaigns")
          .select("id")
          .eq("status", "scheduled")
          .lte("scheduled_at", now)
          .limit(20);
        if (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 });
        }
        const results: any[] = [];
        for (const c of due ?? []) {
          try {
            const r = await dispatchCampaign((c as any).id);
            results.push({ id: (c as any).id, ...r });
          } catch (e: any) {
            results.push({ id: (c as any).id, error: String(e?.message ?? e) });
            await supabaseAdmin.from("push_campaigns")
              .update({ status: "failed" }).eq("id", (c as any).id);
          }
        }
        return Response.json({ ok: true, processed: results.length, results });
      },
      GET: async () => Response.json({ ok: true, hint: "POST to process" }),
    },
  },
});
