import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/charging-stations/stats")({
  server: {
    handlers: {
      GET: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const [{ count: total }, { count: verified }, { data: cityRows }] = await Promise.all([
          supabaseAdmin.from("charging_stations").select("id", { count: "exact", head: true }),
          supabaseAdmin.from("charging_stations").select("id", { count: "exact", head: true }).eq("is_verified", true),
          supabaseAdmin.from("charging_stations").select("city"),
        ]);
        const cities = new Set((cityRows ?? []).map((r: any) => `${r.city}`));
        return Response.json({
          totalStations: total ?? 0,
          verifiedStations: verified ?? 0,
          citiesCount: cities.size,
        });
      },
    },
  },
});
