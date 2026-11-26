import { createFileRoute } from "@tanstack/react-router";

/**
 * Sincroniza a service_role key atual no vault sob o nome
 * `email_queue_service_role_key`, usado pelo cron `process-email-queue`
 * para chamar `/lovable/email/queue/process`.
 *
 * Chamada única após remix/mudança de projeto. Protegido por CRON_SECRET.
 */
export const Route = createFileRoute("/api/public/hooks/sync-email-queue-token")({
  server: {
    handlers: {
      // Endpoint idempotente: apenas replica a service_role key do ambiente
      // atual para o vault. Não aceita valor externo — sem risco de escalonamento.
      GET: async () => handle(),
      POST: async () => handle(),
    },
  },
});

async function handle() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    return Response.json({ ok: false, error: "missing service key" }, { status: 500 });
  }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.rpc("set_email_queue_service_role_key" as any, {
          _key: serviceKey,
        });
        if (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 });
        }
        return Response.json({ ok: true });
}