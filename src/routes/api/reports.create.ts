import { createFileRoute } from "@tanstack/react-router";

const PLANS: Record<string, { label: string; priceCents: number; tipo: string }> = {
  bronze: { label: "Bronze", priceCents: 2990, tipo: "bronze" },
  prata: { label: "Prata", priceCents: 4990, tipo: "prata" },
  ouro: { label: "Ouro", priceCents: 5990, tipo: "ouro" },
  diamante: { label: "Diamante", priceCents: 7490, tipo: "diamante" },
};

export const Route = createFileRoute("/api/reports/create")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json().catch(() => ({}));
        const plate = String(body.plate || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        const plan = PLANS[String(body.plan || "")];
        const email = String(body.email || "").trim().toLowerCase();
        if (plate.length !== 7) return Response.json({ error: "Placa inválida" }, { status: 400 });
        if (!plan) return Response.json({ error: "Plano inválido" }, { status: 400 });
        if (!email.includes("@")) return Response.json({ error: "E-mail inválido" }, { status: 400 });

        const { getAppUserId } = await import("@/lib/api-auth.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const userId = await getAppUserId(request).catch(() => null);
        const { data: report, error } = await supabaseAdmin
          .from("vehicle_reports")
          .insert({ plate, email, plan_type: String(body.plan), consultar_placa_tipo: plan.tipo, status: "pending_payment", user_id: userId })
          .select("id")
          .maybeSingle();
        if (error || !report) return Response.json({ error: error?.message || "Falha ao criar relatório" }, { status: 500 });

        const token = process.env.MP_ACCESS_TOKEN;
        if (!token) {
          return Response.json({ checkoutUrl: `/garagem`, reportId: report.id, error: undefined });
        }
        try {
          const { MercadoPagoConfig, Preference } = await import("mercadopago");
          const client = new MercadoPagoConfig({ accessToken: token });
          const pref = new Preference(client);
          const origin = new URL(request.url).origin;
          const res = await pref.create({ body: {
            items: [{ id: String(report.id), title: `Relatório veicular ${plan.label} — ${plate}`, quantity: 1, unit_price: plan.priceCents / 100, currency_id: "BRL" }],
            external_reference: `vehicle_report:${report.id}`,
            metadata: { reportId: report.id, plate, plan: body.plan, userId },
            back_urls: { success: `${origin}/garagem`, failure: `${origin}/garagem`, pending: `${origin}/garagem` },
            auto_return: "approved",
          } });
          await supabaseAdmin.from("vehicle_reports").update({ mp_preference_id: res.id }).eq("id", report.id);
          return Response.json({ checkoutUrl: res.init_point || res.sandbox_init_point, reportId: report.id });
        } catch (e: any) {
          return Response.json({ error: e?.message || "Falha ao iniciar pagamento" }, { status: 500 });
        }
      },
    },
  },
});