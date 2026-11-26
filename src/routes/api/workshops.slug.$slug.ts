import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/slug/$slug")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const slug = String(params.slug ?? "");
        if (!slug) return Response.json({ error: "slug obrigatório" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: w } = await supabaseAdmin.from("workshops").select("id").eq("slug", slug).maybeSingle();
        if (!w) return Response.json({ error: "Não encontrado" }, { status: 404 });
        const { getWorkshopDetail } = await import("./workshops.$id");
        const detail = await getWorkshopDetail((w as any).id);
        if (!detail) return Response.json({ error: "Não encontrado" }, { status: 404 });
        const publicOk = detail.adminApproved && (detail.subscriptionStatus === "active" || detail.isAdminCreated);
        if (!publicOk) {
          const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
          const check = await requireWorkshopOwner(request, (w as any).id);
          if ("error" in check) return Response.json({ error: "Anúncio aguardando aprovação" }, { status: 404 });
        }
        return Response.json(detail);
      },
    },
  },
});
