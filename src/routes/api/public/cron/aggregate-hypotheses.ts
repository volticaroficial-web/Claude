// Cron diário: consolida correlações Pearson dos runs de estímulo em
// hipóteses públicas de rótulo para PIDs Mode 22.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/cron/aggregate-hypotheses")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.rpc("refresh_obd_pid_label_hypotheses");
        if (error) {
          return new Response(JSON.stringify({ ok: false, error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
        return Response.json({ ok: true, ranAt: new Date().toISOString() });
      },
    },
  },
});
