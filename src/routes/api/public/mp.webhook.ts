import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "node:crypto";

function normalizePaymentId(raw: unknown) {
  const value = String(raw || "").trim();
  if (!value) return "";
  const match = value.match(/\/payments\/(\d+)/) || value.match(/(?:^|\D)(\d{6,})(?:\D|$)/);
  return match?.[1] || value;
}

export const Route = createFileRoute("/api/public/mp/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        let body: any = null;
        try {
          const text = await request.text();
          body = text ? JSON.parse(text) : null;
        } catch {
          body = null;
        }
        const dataId = normalizePaymentId(
          url.searchParams.get("data.id")
          || url.searchParams.get("id")
          || body?.data?.id
          || body?.resource
          || body?.id
        );
        const type = String(
          url.searchParams.get("type")
          || url.searchParams.get("topic")
          || body?.type
          || body?.topic
          || ""
        ).trim();
        const xSig = request.headers.get("x-signature") || "";
        const xReqId = request.headers.get("x-request-id") || "";
        const secret = process.env.MP_WEBHOOK_SECRET;

        // Verify signature (per MP docs: ts + v1)
        if (secret && xSig && dataId) {
          const parts = Object.fromEntries(xSig.split(",").map((p) => p.split("=").map((s) => s.trim()))) as Record<string, string>;
          const ts = parts.ts;
          const v1 = parts.v1;
          if (ts && v1) {
            const manifest = `id:${dataId};request-id:${xReqId};ts:${ts};`;
            const expected = createHmac("sha256", secret).update(manifest).digest("hex");
            const a = Buffer.from(expected);
            const b = Buffer.from(v1);
            if (a.length !== b.length || !timingSafeEqual(a, b)) {
              return new Response("invalid signature", { status: 401 });
            }
          }
        }

        if (type === "payment" && dataId) {
          const token = process.env.MP_ACCESS_TOKEN!;
          const res = await fetch(`https://api.mercadopago.com/v1/payments/${dataId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const payment = await res.json() as any;
            const status = String(payment.status || "unknown");

            // 1) Pagamentos de oficinas (fluxo já existente)
            const workshopId = Number(payment.metadata?.workshop_id || payment.metadata?.workshopId || 0);
            if (workshopId > 0) {
              const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
              const { error: payErr } = await supabaseAdmin.from("payments").upsert({
                mp_payment_id: String(payment.id),
                workshop_id: workshopId,
                source: "workshop",
                entity_ref: `workshop:${workshopId}`,
                status,
                amount_cents: Math.round(Number(payment.transaction_amount || 0) * 100),
                method: payment.payment_method_id || null,
                payer_name: payment.payer?.first_name || null,
                payer_email: payment.payer?.email || null,
                description: payment.description || null,
                paid_at: payment.date_approved || null,
              }, { onConflict: "mp_payment_id" });
              if (payErr) throw payErr;

              // Ativa assinatura da oficina quando aprovado — admin ainda precisa
              // aprovar (`admin_approved`) para virar público.
              if (status === "approved") {
                const expires = new Date();
                expires.setFullYear(expires.getFullYear() + 1);
                await supabaseAdmin.from("workshops").update({
                  subscription_status: "active",
                  subscription_expires_at: expires.toISOString(),
                  mp_payment_id: String(payment.id),
                }).eq("id", workshopId);
              }

              // Aviso ao pagador quando o pagamento é recusado/estornado
              if ((status === "rejected" || status === "refunded" || status === "charged_back") && payment.payer?.email) {
                try {
                  const { data: ws } = await supabaseAdmin.from("workshops").select("name").eq("id", workshopId).maybeSingle();
                  const desc = ws?.name ? `Anúncio da oficina ${ws.name}` : `Anúncio de oficina #${workshopId}`;
                  const amt = Number(payment.transaction_amount || 0);
                  if (status === "rejected") {
                    const { sendPaymentRejectedEmail } = await import("@/lib/branded-notifications.server");
                    await sendPaymentRejectedEmail({ to: payment.payer.email, name: payment.payer.first_name || null, description: desc, amount: amt, reason: payment.status_detail || null });
                  } else {
                    const { sendPaymentRefundedEmail } = await import("@/lib/branded-notifications.server");
                    await sendPaymentRefundedEmail({ to: payment.payer.email, name: payment.payer.first_name || null, description: desc, amount: amt, paymentId: String(payment.id) });
                  }
                } catch (e: any) { console.error("[MP webhook] status notify failed:", e?.message || e); }
              }
            }


            // 2) Pagamentos de RELATÓRIO VEICULAR — dispara consulta e envia e-mail ao CLIENTE
            const extRef = String(payment.external_reference || "");
            const reportIdMeta = Number(payment.metadata?.reportId || payment.metadata?.report_id || 0);
            const reportIdRef = extRef.startsWith("vehicle_report:")
              ? Number(extRef.split(":")[1])
              : extRef.startsWith("report_")
                ? Number(extRef.slice("report_".length))
                : 0;
            const reportId = reportIdMeta || reportIdRef;
            if (reportId > 0) {
              const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
              await supabaseAdmin.from("vehicle_reports").update({
                mp_payment_id: String(payment.id),
                status: status === "approved" ? "processing" : status,
                paid_at: payment.date_approved || null,
              }).eq("id", reportId);

              if (status === "approved") {
                try {
                  const { processVehicleReport } = await import("@/lib/vehicle-report.server");
                  // Não bloqueia a resposta do webhook muito tempo — mas roda inline para
                  // garantir que o MP marque como entregue. Falhas ficam em error_message.
                  await processVehicleReport(reportId);
                } catch (e: any) {
                  console.error("[MP webhook] processVehicleReport failed:", e?.message || e);
                  await supabaseAdmin.from("vehicle_reports").update({
                    status: "failed",
                    error_message: String(e?.message || e),
                  }).eq("id", reportId);
                }
              }

              const amount = Number(payment.transaction_amount || 0);
              const { error: reportPayErr } = await supabaseAdmin.from("payments").upsert({
                mp_payment_id: String(payment.id),
                workshop_id: null,
                source: "report",
                entity_ref: `vehicle_report:${reportId}`,
                status,
                amount_cents: Math.round(amount * 100),
                method: payment.payment_method_id || null,
                payer_name: payment.payer?.first_name || null,
                payer_email: payment.payer?.email || null,
                description: payment.description || `Relatório veicular #${reportId}`,
                paid_at: payment.date_approved || null,
              }, { onConflict: "mp_payment_id" });
              if (reportPayErr) throw reportPayErr;

              if ((status === "rejected" || status === "refunded" || status === "charged_back") && payment.payer?.email) {
                try {
                  const desc = `Relatório veicular #${reportId}`;
                  if (status === "rejected") {
                    const { sendPaymentRejectedEmail } = await import("@/lib/branded-notifications.server");
                    await sendPaymentRejectedEmail({ to: payment.payer.email, name: payment.payer.first_name || null, description: desc, amount, reason: payment.status_detail || null });
                  } else {
                    const { sendPaymentRefundedEmail } = await import("@/lib/branded-notifications.server");
                    await sendPaymentRefundedEmail({ to: payment.payer.email, name: payment.payer.first_name || null, description: desc, amount, paymentId: String(payment.id) });
                  }
                } catch (e: any) { console.error("[MP webhook] report status notify failed:", e?.message || e); }
              }
            }

            // 3) Doações ao projeto VoltiCar — usa pending_donations (external_reference)
            //    pois MP NÃO propaga metadata de preference para o payment.
            const extRef2 = String(payment.external_reference || "");
            const isDonation = extRef2.startsWith("donation:");
            if (isDonation) {
              const { processDonationPayment } = await import("@/lib/donations.server");
              await processDonationPayment(payment);
            }

            // 4) Pagamentos WooCommerce (Loja VoltiCar) — external_reference "WC-<id>"
            const isWoo = extRef2.startsWith("WC-") || extRef2.startsWith("wc-");
            if (isWoo) {
              const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
              const amount = Number(payment.transaction_amount || 0);
              const { error: wooErr } = await supabaseAdmin.from("payments").upsert({
                mp_payment_id: String(payment.id),
                workshop_id: null,
                source: "woocommerce",
                entity_ref: extRef2,
                status,
                amount_cents: Math.round(amount * 100),
                method: payment.payment_method_id || null,
                payer_name: payment.payer?.first_name || null,
                payer_email: payment.payer?.email || null,
                description: payment.description || "Venda Loja VoltiCar",
                paid_at: payment.date_approved || null,
              }, { onConflict: "mp_payment_id" });
              if (wooErr) console.error("[MP webhook] woo upsert failed:", wooErr);
            }

            if (!workshopId && !reportId && !isDonation && !isWoo) {
              console.log("[MP webhook] payment without known metadata:", payment.id);
              // Fallback: só registra se for de fato receita da VoltiCar
              // (conta como recebedora, pagamento regular e valor > 0).
              try {
                const { checkMpRevenue } = await import("@/lib/mp-revenue-filter.server");
                const revenue = await checkMpRevenue(payment);
                if (!revenue.ok) {
                  console.log("[MP webhook] ignorado (não é receita):", payment.id, revenue.reason);
                  return new Response("ok");
                }
                const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
                const amount = Number(payment.transaction_amount || 0);
                await supabaseAdmin.from("payments").upsert({
                  mp_payment_id: String(payment.id),
                  workshop_id: null,
                  source: "other",
                  entity_ref: extRef2 || null,
                  status,
                  amount_cents: Math.round(amount * 100),
                  method: payment.payment_method_id || null,
                  payer_name: payment.payer?.first_name || null,
                  payer_email: payment.payer?.email || null,
                  description: payment.description || null,
                  paid_at: payment.date_approved || null,
                }, { onConflict: "mp_payment_id" });
              } catch (e: any) {
                console.error("[MP webhook] fallback upsert failed:", e?.message || e);
              }
            }
          } else {
            console.error("[MP webhook] Mercado Pago payment fetch failed", { dataId, status: res.status });
          }
        }

        return new Response("ok");
      },
    },
  },
});
