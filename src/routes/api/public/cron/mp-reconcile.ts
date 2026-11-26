import { createFileRoute } from "@tanstack/react-router";

// Reconciliação periódica: consulta o Mercado Pago pelos pagamentos mais recentes
// e faz upsert em `payments`. Garante que dashboard/financeiro fiquem atualizados
// mesmo se um webhook do MP não chegar.

function classify(payment: any): {
  source: string;
  entityRef: string | null;
  workshopId: number | null;
  description: string | null;
} {
  const extRef = String(payment.external_reference || "");
  const md = payment.metadata || {};
  const wsMeta = Number(md.workshop_id || md.workshopId || 0);
  const wsRef = extRef.startsWith("workshop:") ? Number(extRef.split(":")[1]) : 0;
  const workshopId = wsMeta || wsRef || null;
  if (workshopId) {
    return {
      source: "workshop",
      entityRef: `workshop:${workshopId}`,
      workshopId,
      description: payment.description || null,
    };
  }
  const reportIdMeta = Number(md.reportId || md.report_id || 0);
  const reportIdRef = extRef.startsWith("vehicle_report:")
    ? Number(extRef.split(":")[1])
    : extRef.startsWith("report_")
      ? Number(extRef.slice("report_".length))
      : 0;
  const reportId = reportIdMeta || reportIdRef;
  if (reportId) {
    return {
      source: "report",
      entityRef: `vehicle_report:${reportId}`,
      workshopId: null,
      description: payment.description || `Relatório veicular #${reportId}`,
    };
  }
  if (extRef.startsWith("donation:")) {
    return { source: "donation", entityRef: extRef, workshopId: null, description: payment.description || "Apoio VoltiCar" };
  }
  if (extRef.toLowerCase().startsWith("wc-")) {
    return { source: "woocommerce", entityRef: extRef, workshopId: null, description: payment.description || "Venda Loja VoltiCar" };
  }
  return { source: "other", entityRef: extRef || null, workshopId: null, description: payment.description || null };
}

export const Route = createFileRoute("/api/public/cron/mp-reconcile")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();

        const mpToken = process.env.MP_ACCESS_TOKEN;
        if (!mpToken) return Response.json({ error: "no_mp_token" }, { status: 500 });

        const url = new URL(request.url);
        const limit = Math.min(Number(url.searchParams.get("limit") || 50), 200);

        const res = await fetch(
          `https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&limit=${limit}`,
          { headers: { Authorization: `Bearer ${mpToken}` } },
        );
        if (!res.ok) {
          const body = await res.text();
          return Response.json({ error: "mp_error", status: res.status, body }, { status: 502 });
        }
        const data = (await res.json()) as any;
        const results: any[] = data.results || [];

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { checkMpRevenue } = await import("@/lib/mp-revenue-filter.server");
        let upserted = 0;
        let failed = 0;
        let activated = 0;
        let skipped = 0;
        const errors: string[] = [];

        for (const p of results) {
          const revenue = await checkMpRevenue(p);
          if (!revenue.ok) {
            skipped++;
            continue;
          }
          const { source, entityRef, workshopId, description } = classify(p);
          const { error } = await supabaseAdmin.from("payments").upsert(
            {
              mp_payment_id: String(p.id),
              workshop_id: workshopId,
              source,
              entity_ref: entityRef,
              status: String(p.status || "unknown"),
              amount_cents: Math.round(Number(p.transaction_amount || 0) * 100),
              method: p.payment_method_id || null,
              payer_name: p.payer?.first_name || null,
              payer_email: p.payer?.email || null,
              description,
              paid_at: p.date_approved || null,
            },
            { onConflict: "mp_payment_id" },
          );
          if (error) {
            failed++;
            if (errors.length < 5) errors.push(`${p.id}: ${error.message}`);
          } else {
            upserted++;
          }

          // Ativa oficina automaticamente se pagamento aprovado
          if (workshopId && String(p.status) === "approved") {
            const { data: ws } = await supabaseAdmin
              .from("workshops")
              .select("subscription_status")
              .eq("id", workshopId)
              .maybeSingle();
            if (ws && (ws as any).subscription_status !== "active") {
              const expires = new Date();
              expires.setFullYear(expires.getFullYear() + 1);
              await supabaseAdmin
                .from("workshops")
                .update({
                  subscription_status: "active",
                  subscription_expires_at: expires.toISOString(),
                  mp_payment_id: String(p.id),
                })
                .eq("id", workshopId);
              activated++;
            }
          }
        }

        return Response.json({
          ok: true,
          fetched: results.length,
          upserted,
          skipped,
          failed,
          activated,
          errors,
        });
      },
    },
  },
});