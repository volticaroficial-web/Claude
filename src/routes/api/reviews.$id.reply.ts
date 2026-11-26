import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/reviews/$id/reply")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) => {
        const id = Number(params.id);
        if (!Number.isFinite(id)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: rev } = await supabaseAdmin.from("reviews").select("workshop_id").eq("id", id).maybeSingle();
        if (!rev) return Response.json({ error: "Avaliação não encontrada" }, { status: 404 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, (rev as any).workshop_id);
        if ("error" in check) return check.error;
        const body = (await request.json().catch(() => ({}))) as { reply?: string };
        if (typeof body.reply !== "string") return Response.json({ error: "Reply obrigatória" }, { status: 400 });
        const { error } = await supabaseAdmin.from("reviews").update({ owner_reply: body.reply }).eq("id", id);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json({ ok: true });
      },
    },
  },
});
