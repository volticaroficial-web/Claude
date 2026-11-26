import { createFileRoute } from "@tanstack/react-router";

function mapRec(r: any) {
  return {
    id: r.id, workshopId: r.workshop_id, clientName: r.client_name, vehicleInfo: r.vehicle_info,
    serviceType: r.service_type, value: Number(r.value), notes: r.notes,
    performedAt: r.performed_at, createdAt: r.created_at,
  };
}

export const Route = createFileRoute("/api/workshops/$id/service-records")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const workshopId = Number(params.id);
        if (!Number.isFinite(workshopId)) return Response.json([], { status: 400 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.from("workshop_service_records")
          .select("*").eq("workshop_id", workshopId).order("performed_at", { ascending: false });
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json((data ?? []).map(mapRec));
      },
      POST: async ({ request, params }) => {
        const workshopId = Number(params.id);
        if (!Number.isFinite(workshopId)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;
        const body = (await request.json().catch(() => ({}))) as any;
        if (!body.clientName || typeof body.value !== "number" || body.value <= 0 || !body.performedAt) {
          return Response.json({ error: "Campos obrigatórios faltando" }, { status: 400 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.from("workshop_service_records").insert({
          workshop_id: workshopId,
          client_name: body.clientName,
          vehicle_info: body.vehicleInfo || null,
          service_type: body.serviceType || null,
          value: body.value,
          notes: body.notes || null,
          performed_at: new Date(body.performedAt).toISOString(),
        }).select("*").maybeSingle();
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json(mapRec(data));
      },
    },
  },
});
