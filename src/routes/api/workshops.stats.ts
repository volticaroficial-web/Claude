import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/stats")({
  server: {
    handlers: {
      GET: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const [{ data: ws }, { count: revCount }, { count: leadCount }] = await Promise.all([
          supabaseAdmin.from("workshops").select("verified, city, avg_rating, review_count"),
          supabaseAdmin.from("reviews").select("id", { count: "exact", head: true }).eq("pending", false),
          supabaseAdmin.from("leads").select("id", { count: "exact", head: true }),
        ]);
        const rows = ws ?? [];
        const total = rows.length;
        const verified = rows.filter((r: any) => r.verified).length;
        const cities = new Set(rows.map((r: any) => r.city).filter(Boolean)).size;
        const rated = rows.filter((r: any) => (r.review_count ?? 0) > 0);
        const avgRating = rated.length
          ? rated.reduce((s: number, r: any) => s + (r.avg_rating ?? 0), 0) / rated.length
          : 0;
        return Response.json({
          totalWorkshops: total,
          verifiedWorkshops: verified,
          totalReviews: revCount ?? 0,
          totalLeads: leadCount ?? 0,
          citiesCount: cities,
          avgRating: Number(avgRating.toFixed(2)),
        });
      },
    },
  },
});
