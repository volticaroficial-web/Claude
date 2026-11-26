import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/$id/service-records/stats")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const workshopId = Number(params.id);
        if (!Number.isFinite(workshopId)) return Response.json({}, { status: 400 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.from("workshop_service_records")
          .select("value, performed_at, service_type").eq("workshop_id", workshopId);
        if (error) return Response.json({ error: error.message }, { status: 500 });

        const rows = (data ?? []) as Array<{ value: number | string; performed_at: string; service_type: string | null }>;
        const now = new Date();
        const year = now.getFullYear();
        let yearRevenue = 0, yearCount = 0, totalRevenue = 0;
        const byMonth = new Map<string, number>();
        const byType = new Map<string, number>();

        for (const r of rows) {
          const v = Number(r.value);
          totalRevenue += v;
          const d = new Date(r.performed_at);
          if (d.getFullYear() === year) { yearRevenue += v; yearCount += 1; }
          // Last 12 months bucket
          const monthsAgo = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
          if (monthsAgo >= 0 && monthsAgo < 12) {
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            byMonth.set(key, (byMonth.get(key) ?? 0) + v);
          }
          const t = r.service_type || "Outro";
          byType.set(t, (byType.get(t) ?? 0) + v);
        }

        return Response.json({
          totalCount: rows.length,
          totalRevenue,
          yearCount,
          yearRevenue,
          avgTicket: rows.length ? totalRevenue / rows.length : 0,
          byMonth: [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([month, revenue]) => ({ month, revenue })),
          byType: [...byType.entries()].map(([serviceType, revenue]) => ({ serviceType, revenue })),
        });
      },
    },
  },
});
