import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/$id/deactivate")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const workshopId = Number(params.id);
        if (!Number.isFinite(workshopId)) return Response.json({ error: "ID inválido" }, { status: 400 });

        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin
          .from("workshops")
          .update({ subscription_status: "inactive", subscription_expires_at: null })
          .eq("id", workshopId);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json({ ok: true });
      },
    },
  },
});
