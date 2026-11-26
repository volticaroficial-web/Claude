import { createFileRoute } from "@tanstack/react-router";
import { toCarStations, type CarStationRow } from "@/lib/car/car-data";

// Public data only (published stations), small payload for Android Auto / CarPlay.
export const Route = createFileRoute("/api/car/stations")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const lat = Number(url.searchParams.get("lat"));
        const lng = Number(url.searchParams.get("lng"));
        const q = (url.searchParams.get("q") ?? "").trim().slice(0, 60).replace(/[%,()]/g, " ");
        const hasPos = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
        if (!hasPos && q.length < 2) return Response.json({ error: "Informe localização ou busca" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        let query = supabaseAdmin.from("charging_stations")
          .select("id, name, city, state, address, lat, lng, power_kw, connector_type")
          .eq("is_public", true).not("lat", "is", null).limit(300);
        if (q.length >= 2) query = query.or(`name.ilike.%${q}%,city.ilike.%${q}%`);
        else query = query.gte("lat", lat - 0.5).lte("lat", lat + 0.5).gte("lng", lng - 0.5).lte("lng", lng + 0.5);
        const { data, error } = await query;
        if (error) return Response.json({ error: "Falha ao buscar postos" }, { status: 500 });
        return Response.json({ stations: toCarStations((data ?? []) as CarStationRow[], hasPos ? { lat, lng } : null) },
          { headers: { "Cache-Control": "public, max-age=60" } });
      },
    },
  },
});
