import { createFileRoute } from "@tanstack/react-router";

async function detail(id: number) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { mapWorkshop, mapImage, mapReview } = await import("@/lib/api-mappers.server");
  const { data: w } = await supabaseAdmin.from("workshops").select("*").eq("id", id).maybeSingle();
  if (!w) return null;
  const [{ data: images }, { data: reviews }, { count: leadCount }] = await Promise.all([
    supabaseAdmin.from("workshop_images").select("*").eq("workshop_id", id).order("created_at", { ascending: true }),
    supabaseAdmin.from("reviews").select("*").eq("workshop_id", id).eq("pending", false).order("created_at", { ascending: false }).limit(50),
    supabaseAdmin.from("leads").select("id", { count: "exact", head: true }).eq("workshop_id", id),
  ]);
  return {
    ...mapWorkshop(w),
    images: (images ?? []).map(mapImage),
    reviews: (reviews ?? []).map(mapReview),
    leadCount: leadCount ?? 0,
  };
}

export { detail as getWorkshopDetail };

export const Route = createFileRoute("/api/workshops/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const id = Number(params.id);
        if (!Number.isFinite(id)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const w = await detail(id);
        if (!w) return Response.json({ error: "Não encontrado" }, { status: 404 });

        // Visibilidade: público só vê quando aprovado + ativo (ou criado pelo admin).
        // Dono e admin podem ver sempre.
        const publicOk = w.adminApproved && (w.subscriptionStatus === "active" || w.isAdminCreated);
        if (!publicOk) {
          const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
          const check = await requireWorkshopOwner(request, id);
          if ("error" in check) return Response.json({ error: "Anúncio aguardando aprovação" }, { status: 404 });
        }
        return Response.json(w);
      },
      PATCH: async ({ request, params }) => {
        const workshopId = Number(params.id);
        if (!Number.isFinite(workshopId)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;
        const body = (await request.json().catch(() => ({}))) as Record<string, any>;
        const map: Record<string, string> = {
          name: "name", description: "description", city: "city", state: "state",
          neighborhood: "neighborhood", address: "address", zipCode: "zip_code",
          phone: "phone", whatsapp: "whatsapp", instagram: "instagram", website: "website",
          logoUrl: "logo_url", bannerUrl: "banner_url",
          openingHours: "opening_hours", serviceTypes: "service_types", brands: "brands",
        };
        const update: Record<string, any> = {};
        for (const [k, v] of Object.entries(body)) {
          if (map[k]) update[map[k]] = v === "" ? null : v;
        }
        if (Object.keys(update).length === 0) return Response.json({ error: "Nada a atualizar" }, { status: 400 });
        if (!check.isAdmin) update.pending_review = true;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.from("workshops").update(update as any).eq("id", workshopId);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json({ ok: true });
      },
      DELETE: async ({ request, params }) => {
        const workshopId = Number(params.id);
        if (!Number.isFinite(workshopId)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.from("workshops").delete().eq("id", workshopId);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json({ ok: true });
      },
    },
  },
});
