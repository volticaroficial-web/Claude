import { createFileRoute } from "@tanstack/react-router";

// Backfill: consulta Mercado Pago e upserta todos os pagamentos recentes na
// tabela `payments`. Útil quando webhooks antigos não chegaram ou o mapeamento
// mudou. Protegido por token simples (?token=MP_WEBHOOK_SECRET).

function classify(payment: any): { source: string; entityRef: string | null; workshopId: number | null; description: string | null } {
  const extRef = String(payment.external_reference || "");
  const md = payment.metadata || {};
  const wsMeta = Number(md.workshop_id || md.workshopId || 0);
  const wsRef = extRef.startsWith("workshop:") ? Number(extRef.split(":")[1]) : 0;
  const workshopId = wsMeta || wsRef || null;
  if (workshopId) return { source: "workshop", entityRef: `workshop:${workshopId}`, workshopId, description: payment.description || null };

  const reportIdMeta = Number(md.reportId || md.report_id || 0);
  const reportIdRef = extRef.startsWith("vehicle_report:")
    ? Number(extRef.split(":")[1])
    : extRef.startsWith("report_")
      ? Number(extRef.slice("report_".length))
      : 0;
  const reportId = reportIdMeta || reportIdRef;
  if (reportId) return { source: "report", entityRef: `vehicle_report:${reportId}`, workshopId: null, description: payment.description || `Relatório veicular #${reportId}` };

  if (extRef.startsWith("donation:")) {
    return { source: "donation", entityRef: extRef, workshopId: null, description: payment.description || "Apoio VoltiCar" };
  }
  if (extRef.startsWith("WC-") || extRef.startsWith("wc-")) {
    return { source: "woocommerce", entityRef: extRef, workshopId: null, description: payment.description || "Venda Loja VoltiCar" };
  }
  return { source: "other", entityRef: extRef || null, workshopId: null, description: payment.description || null };
}

export const Route = createFileRoute("/api/public/mp/backfill")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const token = url.searchParams.get("token") || "";
        const secret = process.env.MP_WEBHOOK_SECRET || "";
        if (!secret || token !== secret) {
          return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "Content-Type": "application/json" } });
        }

        const mpToken = process.env.MP_ACCESS_TOKEN;
        if (!mpToken) return new Response(JSON.stringify({ error: "no_mp_token" }), { status: 500, headers: { "Content-Type": "application/json" } });

        const limit = Math.min(Number(url.searchParams.get("limit") || 50), 200);
        const offset = Number(url.searchParams.get("offset") || 0);

        const res = await fetch(
          `https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&limit=${limit}&offset=${offset}`,
          { headers: { Authorization: `Bearer ${mpToken}` } }
        );
        if (!res.ok) {
          const body = await res.text();
          return new Response(JSON.stringify({ error: "mp_error", status: res.status, body }), { status: 502, headers: { "Content-Type": "application/json" } });
        }
        const data = (await res.json()) as any;
        const results: any[] = data.results || [];

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { checkMpRevenue } = await import("@/lib/mp-revenue-filter.server");
        const summary: Record<string, number> = {};
        let upserted = 0;
        let failed = 0;
        let skipped = 0;
        const errors: string[] = [];

        for (const p of results) {
          const revenue = await checkMpRevenue(p);
          if (!revenue.ok) {
            skipped++;
            continue;
          }
          const { source, entityRef, workshopId, description } = classify(p);
          summary[source] = (summary[source] || 0) + 1;
          const { error } = await supabaseAdmin.from("payments").upsert({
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
          }, { onConflict: "mp_payment_id" });
          if (error) {
            failed++;
            errors.push(`${p.id}: ${error.message}`);
          } else {
            upserted++;
          }
        }

        return new Response(
          JSON.stringify({ ok: true, fetched: results.length, upserted, skipped, failed, summary, errors: errors.slice(0, 10) }),
          { headers: { "Content-Type": "application/json" } }
        );
      },
    },
  },
});