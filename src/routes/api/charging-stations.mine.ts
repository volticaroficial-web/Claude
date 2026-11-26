import { createFileRoute } from "@tanstack/react-router";

function mapStation(r: any) {
  return {
    id: r.id, name: r.name, address: r.address, city: r.city, state: r.state,
    lat: r.lat, lng: r.lng, powerKw: r.power_kw, connectorType: r.connector_type,
    status: r.status, isVerified: r.is_verified, isPublic: r.is_public,
    priceType: r.price_type, pricePerKwh: r.price_per_kwh, pricePerHour: r.price_per_hour,
    network: r.network, localType: r.local_type, createdAt: r.created_at,
  };
}

export const Route = createFileRoute("/api/charging-stations/mine")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAppUserId, getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const authUser = await getAuthUserFromRequest(request);
        if (!authUser) return Response.json({ stations: [] }, { status: 401 });
        const userId = await getAppUserId(request);
        if (!userId) return Response.json({ stations: [] }, { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("charging_stations")
          .select("*")
          .eq("submitted_by", String(authUser.id))
          .order("created_at", { ascending: false });
        if (error) return Response.json({ stations: [], error: error.message });
        return Response.json({ stations: (data ?? []).map(mapStation) });
      },
    },
  },
});
