import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/garage/passport/$token")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const token = String(params.token || "").trim();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { buildVehicleDetails, mapServiceRecord } = await import("@/lib/garage-api-utils.server");
        const { data: vehicle, error } = await supabaseAdmin.from("user_vehicles").select("*").eq("share_token", token).maybeSingle();
        if (error) return Response.json({ error: error.message }, { status: 500 });
        if (!vehicle) return Response.json({ error: "Passaporte não encontrado" }, { status: 404 });
        const details = await buildVehicleDetails(supabaseAdmin, vehicle);
        const [{ data: records }, { data: expenses }] = await Promise.all([
          supabaseAdmin.from("service_records").select("*").eq("user_vehicle_id", vehicle.id).order("serviced_at", { ascending: true }),
          supabaseAdmin.from("vehicle_expenses").select("*").eq("user_vehicle_id", vehicle.id).order("expense_date", { ascending: false }),
        ]);
        return Response.json({
          ...details,
          serviceRecords: (records ?? []).map(mapServiceRecord),
          expenses: (expenses ?? []).map((e: any) => ({
            id: e.id,
            category: e.category,
            description: e.description,
            amount: Number(e.amount),
            expenseDate: e.expense_date,
            notes: e.notes,
          })),
          generatedAt: new Date().toISOString(),
          passportUrl: new URL(request.url).origin + `/passaporte/${token}`,
        });
      },
    },
  },
});