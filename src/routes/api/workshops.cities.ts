import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/cities")({
  server: {
    handlers: {
      GET: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.from("workshops").select("city, state");
        if (error) return Response.json({ error: error.message }, { status: 500 });
        const seen = new Set<string>();
        const cities: { city: string; state: string }[] = [];
        for (const r of data ?? []) {
          const key = `${r.city}|${r.state}`;
          if (!seen.has(key)) { seen.add(key); cities.push({ city: r.city, state: r.state }); }
        }
        cities.sort((a, b) => a.city.localeCompare(b.city));
        return Response.json(cities);
      },
    },
  },
});
