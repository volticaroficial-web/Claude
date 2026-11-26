import { createFileRoute } from "@tanstack/react-router";
import { toCarTrip } from "@/lib/car/car-data";

// Latest saved trip of the signed-in user (Bearer token), read with RLS as that user.
export const Route = createFileRoute("/api/car/trip")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const user = await getAuthUserFromRequest(request);
        if (!user) return Response.json({ trip: null }, { status: 401 });
        const { createClient } = await import("@supabase/supabase-js");
        const token = (request.headers.get("authorization") ?? "").slice(7);
        const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
          global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false },
        });
        const { data } = await sb.from("saved_routes")
          .select("name, dest_label, dest_lat, dest_lng, distance_km, stops")
          .eq("user_id", user.id).order("updated_at", { ascending: false }).limit(1).maybeSingle();
        return Response.json({ trip: data ? toCarTrip(data) : null }, { headers: { "Cache-Control": "private, no-store" } });
      },
    },
  },
});
