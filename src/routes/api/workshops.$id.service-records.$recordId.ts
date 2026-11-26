import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/$id/service-records/$recordId")({
  server: {
    handlers: {
      DELETE: async ({ request, params }) => {
        const workshopId = Number(params.id);
        const recordId = Number(params.recordId);
        if (!Number.isFinite(workshopId) || !Number.isFinite(recordId)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.from("workshop_service_records")
          .delete().eq("id", recordId).eq("workshop_id", workshopId);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return new Response(null, { status: 204 });
      },
    },
  },
});
