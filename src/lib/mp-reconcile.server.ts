// Reconciliação anti-órfão: consulta o Mercado Pago por external_reference
// e ativa oficinas cujo webhook não tenha chegado.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function reconcileWorkshop(workshopId: number): Promise<{
  reconciled: boolean;
  paymentId?: string;
  status?: string;
}> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return { reconciled: false };

  try {
    const url = `https://api.mercadopago.com/v1/payments/search?external_reference=workshop:${workshopId}&sort=date_created&criteria=desc&limit=5`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return { reconciled: false };
    const json = (await res.json()) as any;
    const results: any[] = json.results || [];
    const approved = results.find((p) => String(p.status) === "approved");

    // Sempre faz upsert de payments encontrados (mantém histórico em dia)
    for (const p of results) {
      await supabaseAdmin.from("payments").upsert(
        {
          mp_payment_id: String(p.id),
          workshop_id: workshopId,
          status: String(p.status || "unknown"),
          amount_cents: Math.round(Number(p.transaction_amount || 0) * 100),
          method: p.payment_method_id || null,
          payer_name: p.payer?.first_name || null,
          payer_email: p.payer?.email || null,
          description: p.description || null,
          paid_at: p.date_approved || null,
        },
        { onConflict: "mp_payment_id" },
      );
    }

    if (!approved) return { reconciled: false };

    // Ativa assinatura se ainda não estiver ativa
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
          mp_payment_id: String(approved.id),
        })
        .eq("id", workshopId);
      return { reconciled: true, paymentId: String(approved.id), status: "approved" };
    }
    return { reconciled: false, paymentId: String(approved.id), status: "approved" };
  } catch (e: any) {
    console.error("[reconcileWorkshop] failed:", e?.message || e);
    return { reconciled: false };
  }
}
