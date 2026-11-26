/**
 * Click tracking redirect.
 * URL: /r/p/{campaignId}?d={deliveryId}&u={destUrl}
 * Marca a entrega como clicada, incrementa contador na campanha e redireciona.
 */
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/r/p/$campaignId")({
  ssr: false,
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const url = new URL(request.url);
        const deliveryId = Number(url.searchParams.get("d") ?? 0);
        const dest = url.searchParams.get("u") || "/";
        const campaignId = Number(params.campaignId);
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          if (deliveryId > 0) {
            await supabaseAdmin
              .from("push_campaign_deliveries")
              .update({ clicked_at: new Date().toISOString() })
              .eq("id", deliveryId)
              .is("clicked_at", null);
          }
          // Increment click_count (best-effort; non-atomic acceptable for analytics)
          const { data: cur } = await supabaseAdmin
            .from("push_campaigns").select("click_count").eq("id", campaignId).single();
          await supabaseAdmin.from("push_campaigns")
            .update({ click_count: ((cur as any)?.click_count ?? 0) + 1 })
            .eq("id", campaignId);
        } catch {
          // swallow — never block the redirect
        }
        return new Response(null, {
          status: 302,
          headers: { Location: dest.startsWith("http") || dest.startsWith("/") ? dest : `/${dest}` },
        });
      },
    },
  },
  loader: () => { throw redirect({ to: "/" }); },
});
