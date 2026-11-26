import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/featured")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const limit = Math.min(Number(url.searchParams.get("limit")) || 8, 50);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { mapWorkshop } = await import("@/lib/api-mappers.server");
        const { data } = await supabaseAdmin
          .from("workshops")
          .select("*")
          .eq("verified", true)
          .eq("admin_approved", true)
          .or("subscription_status.eq.active,is_admin_created.eq.true")
          .in("plan", ["premium", "sponsored"])
          .order("avg_rating", { ascending: false })
          .limit(limit);
        return Response.json((data ?? []).map(mapWorkshop));
      },
    },
  },
});
