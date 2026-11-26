import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/classificados/$id/view")({
  server: {
    handlers: {
      POST: async ({ params }) => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: newCount } = await supabaseAdmin.rpc("bump_listing_view", { _listing_id: String(params.id) });
          if (typeof newCount === "number" && newCount > 0 && newCount % 10 === 0) {
            const { maybeNotifyListingViewMilestone } = await import("@/lib/listing-stats.server");
            maybeNotifyListingViewMilestone(String(params.id), newCount).catch(() => {});
          }
        } catch {}
        return new Response(null, { status: 204 });
      },
    },
  },
});
