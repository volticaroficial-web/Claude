import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/reports/$id/pdf")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const id = Number(params.id);
        const { getAppUserId } = await import("@/lib/api-auth.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const userId = await getAppUserId(request);
        if (!userId) return Response.json({ error: "Não autenticado" }, { status: 401 });
        const { data, error } = await supabaseAdmin.from("vehicle_reports").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
        if (error) return Response.json({ error: error.message }, { status: 500 });
        if (!data) return Response.json({ error: "Relatório não encontrado" }, { status: 404 });

        // Se o relatório já foi gerado, serve o HTML salvo (mesmo enviado por e-mail)
        if (data.report_html) {
          const html = `${data.report_html}\n<script>setTimeout(()=>window.print(),400)</script>`;
          return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
        }

        const html = `<!doctype html><html><head><meta charset="utf-8"><title>Relatório ${data.plate}</title><style>body{font-family:Arial,sans-serif;padding:32px;color:#0f172a}h1{color:#2563eb}.box{border:1px solid #cbd5e1;border-radius:12px;padding:16px;margin:12px 0}</style></head><body><h1>Relatório Veicular VoltiCar</h1><div class="box"><strong>Placa:</strong> ${data.plate}<br><strong>Plano:</strong> ${data.plan_type}<br><strong>Status:</strong> ${data.status}<br><strong>Solicitado em:</strong> ${new Date(data.created_at).toLocaleString("pt-BR")}</div><p>O relatório completo ficará disponível assim que o processamento for concluído.</p></body></html>`;
        return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      },
    },
  },
});
