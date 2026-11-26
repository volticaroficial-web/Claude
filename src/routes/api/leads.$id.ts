import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/leads/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const id = Number(params.id);
        if (!Number.isFinite(id)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: lead } = await supabaseAdmin.from("leads").select("*").eq("id", id).maybeSingle();
        if (!lead) return Response.json({ error: "Lead não encontrado" }, { status: 404 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, (lead as any).workshop_id);
        if ("error" in check) return check.error;
        return Response.json(lead);
      },
      PATCH: async ({ request, params }) => {
        const id = Number(params.id);
        if (!Number.isFinite(id)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: lead } = await supabaseAdmin.from("leads").select("workshop_id").eq("id", id).maybeSingle();
        if (!lead) return Response.json({ error: "Lead não encontrado" }, { status: 404 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, (lead as any).workshop_id);
        if ("error" in check) return check.error;
        const body = (await request.json().catch(() => ({}))) as { status?: string };
        const allowed = ["new", "contacted", "closed", "converted"];
        if (!body.status || !allowed.includes(body.status)) {
          return Response.json({ error: "Status inválido" }, { status: 400 });
        }
        const { error } = await supabaseAdmin.from("leads").update({ status: body.status }).eq("id", id);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json({ ok: true });
      },
    },
  },
});
