import { createFileRoute } from "@tanstack/react-router";

// Cron-triggered: fetches WooCommerce products and caches them.
// Public endpoint protected by apikey header (Supabase anon).
export const Route = createFileRoute("/api/public/sync/woocommerce")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const { wcFetch } = await import("@/lib/wc.server");
        let products: any[] = [];
        try {
          products = await wcFetch<any[]>("/products", { per_page: 100, status: "publish" }, "pecas");
        } catch (e: any) {
          return Response.json({ error: e?.message || "Woo fetch failed" }, { status: 502 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { syncWooCommerceOrders } = await import("@/lib/woocommerce-orders-sync.server");
        const rows = products.map((p) => ({
          wp_id: p.id,
          data: {
            source: "woocommerce",
            name: p.name,
            slug: p.slug,
            price: p.price,
            regular_price: p.regular_price,
            sale_price: p.sale_price,
            permalink: p.permalink,
            short_description: p.short_description,
            images: (p.images || []).map((i: any) => ({ src: i.src, alt: i.alt })),
            categories: (p.categories || []).map((c: any) => c.name),
            stock_status: p.stock_status,
          },
          cached_at: new Date().toISOString(),
        }));
        if (rows.length) {
          const { error } = await supabaseAdmin.from("classified_cache").upsert(rows, { onConflict: "wp_id" });
          if (error) return Response.json({ error: error.message }, { status: 500 });
        }
        const orderResults = await syncWooCommerceOrders(supabaseAdmin);
        return Response.json({ ok: true, synced: rows.length, orderResults });
      },
    },
  },
});
