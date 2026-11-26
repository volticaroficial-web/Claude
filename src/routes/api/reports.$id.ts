import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/reports/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const id = Number(params.id);
        if (!Number.isFinite(id)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { getAppUserId } = await import("@/lib/api-auth.server");
        const userId = await getAppUserId(request);
        if (!userId) return Response.json({ error: "Não autenticado" }, { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: r } = await supabaseAdmin
          .from("vehicle_reports")
          .select("*")
          .eq("id", id)
          .eq("user_id", userId)
          .maybeSingle();
        if (!r) return Response.json({ error: "Não encontrado" }, { status: 404 });
        return Response.json({
          id: r.id,
          plate: r.plate,
          email: r.email,
          planType: r.plan_type,
          status: r.status,
          consultarPlacaTipo: r.consultar_placa_tipo,
          protocolo: r.protocolo,
          paidAt: r.paid_at,
          createdAt: r.created_at,
          emailSentAt: r.email_sent_at,
          errorMessage: r.error_message,
          hasReport: !!r.report_html,
        });
      },
    },
  },
});
