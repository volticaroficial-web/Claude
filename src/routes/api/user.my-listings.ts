import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/user/my-listings")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const u = await getAuthUserFromRequest(request);
        if (!u?.email) {
          return Response.json({ results: [], mapped: false });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("external_listings")
          .select("wp_id, title, slug, permalink, price, brand, model, year, km, color, sistema, cidade, thumbnail, status, synced_at")
          .ilike("owner_email", u.email)
          .eq("status", "publish")
          .order("synced_at", { ascending: false });

        if (error) {
          console.error("[my-listings] db error:", error);
          return Response.json({ results: [], mapped: false });
        }

        const results = (data ?? []).map((r) => ({
          id: r.wp_id,
          nome: r.title,
          slug: r.slug,
          url: r.permalink,
          preco: r.price ? Number(r.price) : null,
          ano: r.year,
          marca: r.brand,
          modelo: r.model,
          quilometragem: r.km,
          cor: r.color,
          sistema: r.sistema,
          cidade: r.cidade,
          thumbnail: r.thumbnail,
          galeria: r.thumbnail ? [r.thumbnail] : [],
          destaque: false,
        }));

        return Response.json({ results, mapped: true });
      },
    },
  },
});
