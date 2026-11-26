import { createServerFn } from "@tanstack/react-start";

type DonationInput = {
  amount: number;
  displayName: string;
  message?: string;
  anonymous?: boolean;
  goalId?: string;
  contact?: string;
  backUrl?: string;
};

export const createDonationPreference = createServerFn({ method: "POST" })
  .inputValidator((d: DonationInput) => {
    if (!d || typeof d.amount !== "number" || !(d.amount > 0)) {
      throw new Error("Valor inválido");
    }
    if (!d.displayName || typeof d.displayName !== "string" || d.displayName.trim().length < 2) {
      throw new Error("Informe seu nome");
    }
    return d;
  })
  .handler(async ({ data }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) throw new Error("MP_ACCESS_TOKEN ausente");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const amount = Math.round(data.amount * 100) / 100;
    const displayName = data.displayName.trim().slice(0, 60);
    const message = (data.message || "").trim().slice(0, 200) || null;
    const anonymous = !!data.anonymous;
    const goalId = data.goalId || null;
    const contact = (data.contact || "").trim().slice(0, 120) || null;

    // 1) Salva os dados ANTES de criar a preferência — MP não propaga metadata de
    //    preference para o objeto de payment; usamos external_reference como chave.
    const { data: pending, error: insErr } = await supabaseAdmin
      .from("pending_donations")
      .insert({
        external_ref: "tmp", // placeholder, atualizado abaixo
        display_name: displayName,
        message,
        anonymous,
        goal_id: goalId,
        contact,
        amount,
      })
      .select("id")
      .single();
    if (insErr || !pending) throw new Error("Falha ao registrar doação");

    const externalRef = `donation:${pending.id}`;
    await supabaseAdmin
      .from("pending_donations")
      .update({ external_ref: externalRef })
      .eq("id", pending.id);

    // Retorno em rota raiz: evita 404 em domínios/proxies que ainda não reconheçam
    // deep-link direto em /apoiar após sair do Mercado Pago.
    const requestedBackUrl = new URL(data.backUrl || "https://hub.volticar.com.br");
    const backUrl = new URL(requestedBackUrl.origin);
    backUrl.searchParams.set("apoiar", "1");
    backUrl.searchParams.set("obrigado", pending.id);

    const { MercadoPagoConfig, Preference } = await import("mercadopago");
    const client = new MercadoPagoConfig({ accessToken: token });
    const pref = new Preference(client);

    const res = await pref.create({
      body: {
        items: [{
          id: "donation",
          title: "Apoio VoltiCar",
          quantity: 1,
          unit_price: amount,
          currency_id: "BRL",
        }],
        external_reference: externalRef,
        metadata: {
          kind: "donation",
          pending_id: pending.id,
        },
        back_urls: { success: backUrl.toString(), failure: backUrl.toString(), pending: backUrl.toString() },
        auto_return: "approved",
        notification_url: `${requestedBackUrl.origin}/api/public/mp/webhook`,
      },
    });
    return {
      id: res.id,
      init_point: res.init_point,
      sandbox_init_point: res.sandbox_init_point,
      ref: pending.id,
    };
  });

export const getDonationStatus = createServerFn({ method: "GET" })
  .inputValidator((d: { ref: string }) => {
    if (!d?.ref) throw new Error("ref obrigatório");
    return d;
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("pending_donations")
      .select("status,display_name,amount,anonymous,mp_payment_id")
      .eq("id", data.ref)
      .maybeSingle();
    return row || null;
  });

export const reconcileDonationPayment = createServerFn({ method: "POST" })
  .inputValidator((d: { ref: string; paymentId?: string | null }) => {
    if (!d?.ref) throw new Error("ref obrigatório");
    return d;
  })
  .handler(async ({ data }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) throw new Error("MP_ACCESS_TOKEN ausente");

    let payment: any = null;
    const paymentId = String(data.paymentId || "").trim();
    if (paymentId && paymentId !== "null") {
      const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) payment = await res.json();
    }

    if (!payment) {
      const ref = encodeURIComponent(`donation:${data.ref}`);
      const res = await fetch(`https://api.mercadopago.com/v1/payments/search?external_reference=${ref}&sort=date_created&criteria=desc&limit=5`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json() as any;
        payment = (json.results || [])[0] || null;
      }
    }

    if (payment) {
      const { processDonationPayment } = await import("@/lib/donations.server");
      await processDonationPayment(payment);
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("pending_donations")
      .select("status,display_name,amount,anonymous,mp_payment_id")
      .eq("id", data.ref)
      .maybeSingle();
    return row || null;
  });
