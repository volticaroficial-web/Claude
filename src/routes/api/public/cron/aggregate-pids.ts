// Cron endpoint chamado por pg_cron (apikey header) — atualiza agregados do
// Laboratório OBD a partir das descobertas brutas dos usuários.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/cron/aggregate-pids")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.rpc("refresh_obd_pid_aggregates");
        if (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 });
        }
        return Response.json({ ok: true, ts: new Date().toISOString() });
      },
    },
  },
});
