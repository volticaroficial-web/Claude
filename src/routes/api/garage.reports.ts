import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/garage/reports")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAppUserId } = await import("@/lib/api-auth.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const userId = await getAppUserId(request);
        if (!userId) return Response.json({ error: "Não autenticado" }, { status: 401 });
        const { data, error } = await supabaseAdmin
          .from("vehicle_reports")
          .select("id, plate, plan_type, status, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json((data ?? []).map((r) => ({ id: r.id, plate: r.plate, planType: r.plan_type, status: r.status, createdAt: r.created_at })));
      },
    },
  },
});