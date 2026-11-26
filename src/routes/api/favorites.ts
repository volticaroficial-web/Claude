import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/favorites")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const sessionId = url.searchParams.get("sessionId");
        if (!sessionId) return Response.json([]);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: rows } = await supabaseAdmin
          .from("favorites")
          .select("workshop_id, workshops(*)")
          .eq("session_id", sessionId);
        const out = (rows ?? []).map((r: any) => {
          const w = r.workshops;
          return w ? {
            id: w.id, name: w.name, slug: w.slug, city: w.city, state: w.state,
            avgRating: w.avg_rating ?? 0, reviewCount: w.review_count ?? 0,
            logoUrl: w.logo_url, bannerUrl: w.banner_url, plan: w.plan, verified: w.verified,
          } : { id: r.workshop_id };
        });
        return Response.json(out);
      },
      POST: async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as { workshopId?: number; sessionId?: string };
        if (!body.workshopId || !body.sessionId) return Response.json({ error: "Faltam parâmetros" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // Avoid duplicates
        const { data: existing } = await supabaseAdmin.from("favorites")
          .select("id").eq("session_id", body.sessionId).eq("workshop_id", body.workshopId).maybeSingle();
        if (!existing) {
          await supabaseAdmin.from("favorites").insert({
            workshop_id: body.workshopId, session_id: body.sessionId,
          });
          // Best-effort: avisa o dono da oficina (rate-limit: 1x/dia por oficina)
          try {
            const { data: ws } = await supabaseAdmin.from("workshops")
              .select("id, name, slug, owner_user_id").eq("id", body.workshopId).maybeSingle();
            if (ws?.owner_user_id) {
              const { data: u } = await supabaseAdmin.from("users")
                .select("email, name").eq("id", ws.owner_user_id).maybeSingle();
              const email = (u?.email || "").trim().toLowerCase();
              if (email) {
                const today = new Date().toISOString().slice(0, 10);
                const label = `workshop_favorited:${ws.id}:${today}`;
                const { data: prev } = await supabaseAdmin.from("email_send_log")
                  .select("id").eq("template_name", label).eq("recipient_email", email).limit(1);
                if (!prev || prev.length === 0) {
                  const { count } = await supabaseAdmin.from("favorites")
                    .select("id", { count: "exact", head: true }).eq("workshop_id", ws.id);
                  const { sendWorkshopFavoritedEmail } = await import("@/lib/branded-notifications.server");
                  await sendWorkshopFavoritedEmail({ to: email, ownerName: u?.name ?? null, workshopName: ws.name, workshopSlug: ws.slug, totalFavorites: count ?? undefined });
                  await supabaseAdmin.from("email_send_log").insert({ template_name: label, recipient_email: email, status: "sent" });
                }
              }
            }
          } catch (e: any) { console.error("[favorites] notify owner failed:", e?.message || e); }
        }
        return Response.json({ ok: true });
      },
    },
  },
});
