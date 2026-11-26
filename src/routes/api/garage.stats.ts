import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/garage/stats")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAppUserId } = await import("@/lib/api-auth.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const userId = await getAppUserId(request);
        if (!userId) return Response.json({ error: "Não autenticado" }, { status: 401 });

        const { data: vehicles } = await supabaseAdmin
          .from("user_vehicles").select("id").eq("user_id", userId);
        const vehicleIds = (vehicles ?? []).map((v) => v.id);

        let totalServices = 0;
        if (vehicleIds.length) {
          const { count } = await supabaseAdmin
            .from("service_records").select("id", { count: "exact", head: true }).in("user_vehicle_id", vehicleIds);
          totalServices = count ?? 0;
        }

        const monthlyCosts: { month: string; total: number }[] = [];
        const vehicleYearlyTotals: Record<number, number> = {};
        if (vehicleIds.length) {
          const { data: exps } = await supabaseAdmin
            .from("vehicle_expenses").select("amount, expense_date, user_vehicle_id").in("user_vehicle_id", vehicleIds);
          const byMonth = new Map<string, number>();
          const thisYear = new Date().getFullYear();
          (exps ?? []).forEach((e: any) => {
            const d = new Date(e.expense_date);
            const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            byMonth.set(k, (byMonth.get(k) ?? 0) + Number(e.amount || 0));
            if (d.getFullYear() === thisYear) {
              vehicleYearlyTotals[e.user_vehicle_id] = (vehicleYearlyTotals[e.user_vehicle_id] ?? 0) + Number(e.amount || 0);
            }
          });
          Array.from(byMonth.entries()).sort(([a], [b]) => a.localeCompare(b)).forEach(([month, total]) => monthlyCosts.push({ month, total }));
        }

        return Response.json({
          totalVehicles: vehicleIds.length,
          totalServices,
          monthlyCosts,
          vehicleYearlyTotals,
        });
      },
    },
  },
});
