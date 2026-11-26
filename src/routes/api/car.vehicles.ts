import { createFileRoute } from "@tanstack/react-router";
import { toCarVehicles, type CarVehicleRow } from "@/lib/car/car-data";

// Signed-in user's garage vehicles (Bearer token) for CarPlay / Android Auto.
export const Route = createFileRoute("/api/car/vehicles")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAppUserId } = await import("@/lib/api-auth.server");
        const userId = await getAppUserId(request);
        if (!userId) return Response.json({ vehicles: [] }, { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.from("user_vehicles")
          .select("id, nickname, brand_text, model_text, purchase_year, license_plate, is_default")
          .eq("user_id", userId).order("created_at", { ascending: false }).limit(20);
        if (error) return Response.json({ error: "Falha ao buscar veículos" }, { status: 500 });
        return Response.json({ vehicles: toCarVehicles((data ?? []) as CarVehicleRow[]) }, { headers: { "Cache-Control": "private, no-store" } });
      },
    },
  },
});
