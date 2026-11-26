import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/garage/vehicles/$id/service-records")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const { getGarageContext, mapServiceRecord } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;
        const { data, error } = await ctx.supabaseAdmin
          .from("service_records")
          .select("*")
          .eq("user_vehicle_id", vehicleId)
          .order("serviced_at", { ascending: false });
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json((data ?? []).map(mapServiceRecord));
      },
      POST: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const { getGarageContext, mapServiceRecord } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;
        const body = await request.json().catch(() => ({}));
        const title = String(body.title || "").trim();
        if (!title) return Response.json({ error: "Título obrigatório" }, { status: 400 });
        const { data, error } = await ctx.supabaseAdmin
          .from("service_records")
          .insert({
            user_vehicle_id: vehicleId,
            title,
            description: body.description || null,
            km_at_service: body.kmAtService ? Number(body.kmAtService) : null,
            serviced_at: body.servicedAt ? new Date(body.servicedAt).toISOString() : new Date().toISOString(),
            workshop_name: body.workshopName || null,
            cost: body.cost || null,
          })
          .select("*")
          .maybeSingle();
        if (error || !data) return Response.json({ error: error?.message || "Falha ao registrar serviço" }, { status: 500 });
        if (body.kmAtService && Number(body.kmAtService) > Number(ctx.vehicle!.current_km || 0)) {
          await ctx.supabaseAdmin.from("user_vehicles").update({ current_km: Number(body.kmAtService), updated_at: new Date().toISOString() }).eq("id", vehicleId);
        }
        // Auto-sync com Gastos quando há custo informado
        const costNum = body.cost ? parseFloat(String(body.cost).replace(/[^0-9,.]/g, "").replace(",", ".")) : 0;
        if (costNum > 0) {
          await ctx.supabaseAdmin.from("vehicle_expenses").insert({
            user_vehicle_id: vehicleId,
            category: "manutencao",
            description: title,
            amount: costNum,
            expense_date: (body.servicedAt ? new Date(body.servicedAt) : new Date()).toISOString().slice(0, 10),
            notes: `Auto-sync · serviço #${data.id}${body.workshopName ? ` · ${body.workshopName}` : ""}`,
          });
        }
        return Response.json(mapServiceRecord(data));
      },
    },
  },
});