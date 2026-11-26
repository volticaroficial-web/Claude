type DonationProcessResult = {
  ok: boolean;
  pendingId?: string;
  status?: string;
  reason?: string;
};

function getPaymentStatus(payment: any) {
  return String(payment?.status || "unknown");
}

function getPaymentId(payment: any) {
  return String(payment?.id || "").trim();
}

function getPaymentAmount(payment: any, fallback: unknown) {
  const amount = Number(payment?.transaction_amount ?? fallback ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

function getPayerName(payment: any, fallback: string) {
  const name = [payment?.payer?.first_name, payment?.payer?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  return name || fallback;
}

export async function processDonationPayment(payment: any): Promise<DonationProcessResult> {
  const paymentId = getPaymentId(payment);
  const externalReference = String(payment?.external_reference || "");
  const pendingId = externalReference.startsWith("donation:")
    ? externalReference.slice("donation:".length)
    : "";

  if (!paymentId) return { ok: false, reason: "payment_without_id" };
  if (!pendingId) return { ok: false, reason: "not_a_donation" };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: pending } = await supabaseAdmin
    .from("pending_donations")
    .select("*")
    .eq("id", pendingId)
    .maybeSingle();

  if (!pending) return { ok: false, pendingId, reason: "pending_not_found" };

  const status = getPaymentStatus(payment);
  const amount = getPaymentAmount(payment, pending.amount);
  const paidAt = payment?.date_approved || null;
  const payerName = getPayerName(payment, pending.display_name);
  const payerEmail = payment?.payer?.email || null;

  const { error: paymentErr } = await supabaseAdmin.from("payments").upsert({
    mp_payment_id: paymentId,
    workshop_id: null,
    source: "donation",
    entity_ref: `donation:${pendingId}`,
    status,
    amount_cents: Math.round(amount * 100),
    method: payment?.payment_method_id || null,
    payer_name: payerName,
    payer_email: payerEmail,
    description: "Apoio VoltiCar",
    paid_at: paidAt,
  }, { onConflict: "mp_payment_id" });
  if (paymentErr) return { ok: false, pendingId, status, reason: `payment_upsert_failed:${paymentErr.message}` };

  const { error: pendingErr } = await supabaseAdmin
    .from("pending_donations")
    .update({ status, mp_payment_id: paymentId })
    .eq("id", pendingId);
  if (pendingErr) return { ok: false, pendingId, status, reason: `pending_update_failed:${pendingErr.message}` };

  if (status !== "approved") return { ok: true, pendingId, status };

  if (!pending.processed_at) {
    const { data: existing } = await supabaseAdmin
      .from("supporters")
      .select("id")
      .ilike("contact", `mp:${paymentId}%`)
      .limit(1);

    if (!existing || existing.length === 0) {
      const { error: supporterErr } = await supabaseAdmin.from("supporters").insert({
        display_name: pending.display_name,
        amount,
        message: pending.message,
        anonymous: pending.anonymous,
        approved: true,
        contact: `mp:${paymentId}` + (pending.contact ? ` · ${pending.contact}` : ""),
      });
      if (supporterErr) return { ok: false, pendingId, status, reason: `supporter_insert_failed:${supporterErr.message}` };
    }

    if (pending.goal_id) {
      const { data: goal } = await supabaseAdmin
        .from("funding_goals")
        .select("current_amount")
        .eq("id", pending.goal_id)
        .maybeSingle();

      if (goal) {
        const { error: goalErr } = await supabaseAdmin
          .from("funding_goals")
          .update({ current_amount: Number(goal.current_amount || 0) + amount })
          .eq("id", pending.goal_id);
        if (goalErr) return { ok: false, pendingId, status, reason: `goal_update_failed:${goalErr.message}` };
      }
    }

    const { error: processedErr } = await supabaseAdmin
      .from("pending_donations")
      .update({ status, mp_payment_id: paymentId, processed_at: new Date().toISOString() })
      .eq("id", pendingId);
    if (processedErr) return { ok: false, pendingId, status, reason: `processed_update_failed:${processedErr.message}` };

    // Agradecimento ao doador (best-effort)
    try {
      const donorEmail =
        (payerEmail && /@/.test(payerEmail) && payerEmail) ||
        (pending.contact && /@/.test(pending.contact) && pending.contact.trim()) ||
        null;
      if (donorEmail) {
        const { sendDonationThanksEmail } = await import("./branded-notifications.server");
        await sendDonationThanksEmail({
          to: donorEmail,
          donorName: pending.anonymous ? null : (pending.display_name || payerName),
          amount,
          paymentId,
        });
      }
    } catch (e) {
      console.error("[donation] thanks email falhou:", e);
    }
  }

  return { ok: true, pendingId, status };
}
