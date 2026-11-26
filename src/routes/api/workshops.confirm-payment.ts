import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/confirm-payment")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const u = await getAuthUserFromRequest(request);
        if (!u) return Response.json({ error: "Não autenticado" }, { status: 401 });

        const { paymentId } = (await request.json().catch(() => ({}))) as { paymentId?: string };
        if (!paymentId) return Response.json({ error: "paymentId obrigatório" }, { status: 400 });

        const token = process.env.MP_ACCESS_TOKEN;
        if (!token) return Response.json({ error: "MP não configurado" }, { status: 500 });

        const r = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!r.ok) return Response.json({ error: `MP ${r.status}` }, { status: 502 });
        const payment = (await r.json()) as any;
        const status = String(payment.status || "unknown");
        const workshopId = Number(payment.metadata?.workshop_id || payment.metadata?.workshopId || 0);
        if (!workshopId) return Response.json({ error: "Pagamento sem oficina associada" }, { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("payments").upsert({
          mp_payment_id: String(payment.id),
          workshop_id: workshopId,
          status,
          amount_cents: Math.round(Number(payment.transaction_amount || 0) * 100),
          method: payment.payment_method_id || null,
          payer_name: payment.payer?.first_name || null,
          payer_email: payment.payer?.email || null,
          description: payment.description || null,
          paid_at: payment.date_approved || null,
        }, { onConflict: "mp_payment_id" });

        if (status === "approved") {
          const expires = new Date();
          expires.setFullYear(expires.getFullYear() + 1);
          await supabaseAdmin.from("workshops").update({
            subscription_status: "active",
            subscription_expires_at: expires.toISOString(),
            mp_payment_id: String(payment.id),
          }).eq("id", workshopId);
          return Response.json({ ok: true, status });
        }
        return Response.json({ ok: false, status });
      },
    },
  },
});
