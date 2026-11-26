import { createFileRoute } from "@tanstack/react-router";

// Sincroniza pedidos das duas lojas WooCommerce (peças e veículos) para `payments`
// - Chamado pelo pg_cron a cada 15 min (via apikey header)
// - Idempotente: mp_payment_id UNIQUE evita duplicatas; sempre faz upsert
// - entity_ref prefixado por loja: "pecas:<id>" / "veiculos:<id>" para não colidir

export const Route = createFileRoute("/api/public/hooks/sync-woocommerce-orders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { syncWooCommerceOrders } = await import("@/lib/woocommerce-orders-sync.server");
        const results = await syncWooCommerceOrders(supabaseAdmin);

        return Response.json({ ok: true, results });
      },
    },
  },
});
