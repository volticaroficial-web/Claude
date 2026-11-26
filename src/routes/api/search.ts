import { createFileRoute } from "@tanstack/react-router";

type Hit = {
  kind: "oficina" | "eletroposto" | "produto";
  label: string;
  sub: string;
  href: string;
};

export const Route = createFileRoute("/api/search")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
        if (q.length < 2) return Response.json({ results: [] as Hit[] });

        const like = `%${q}%`;
        const results: Hit[] = [];

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const [workshops, stations, products] = await Promise.allSettled([
          supabaseAdmin
            .from("workshops")
            .select("name,slug,city,state")
            .eq("admin_approved", true)
            .or("subscription_status.eq.active,is_admin_created.eq.true")
            .or(`name.ilike.${like},city.ilike.${like},address.ilike.${like}`)
            .limit(4),
          supabaseAdmin
            .from("charging_stations")
            .select("id,name,city,state")
            .eq("is_public", true)
            .or(`name.ilike.${like},city.ilike.${like},address.ilike.${like}`)
            .limit(4),
          (async () => {
            const { wcFetch } = await import("@/lib/wc.server");
            return wcFetch<any[]>("/products", { per_page: 4, status: "publish", search: q });
          })(),
        ]);

        if (workshops.status === "fulfilled") {
          for (const w of ((workshops.value as any).data ?? []) as any[]) {
            results.push({
              kind: "oficina",
              label: w.name,
              sub: [w.city, w.state].filter(Boolean).join(" - "),
              href: `/oficina/${w.slug}`,
            });
          }
        }

        if (stations.status === "fulfilled") {
          for (const s of ((stations.value as any).data ?? []) as any[]) {
            results.push({
              kind: "eletroposto",
              label: s.name,
              sub: [s.city, s.state].filter(Boolean).join(" - "),
              href: `/eletroposto/${s.id}`,
            });
          }
        }

        if (products.status === "fulfilled") {
          for (const p of ((products.value as any) ?? []) as any[]) {
            results.push({
              kind: "produto",
              label: p.name,
              sub: p.price ? `R$ ${Number(p.price).toLocaleString("pt-BR")}` : "Loja",
              href: `/loja?busca=${encodeURIComponent(p.name)}`,
            });
          }
        }

        return Response.json({ results });
      },
    },
  },
});