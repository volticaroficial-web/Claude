import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/$id/checkout")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const workshopId = Number(params.id);
        if (!Number.isFinite(workshopId)) return Response.json({ error: "ID inválido" }, { status: 400 });

        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;

        const token = process.env.MP_ACCESS_TOKEN;
        const publicKey = process.env.MP_PUBLIC_KEY ?? "";
        if (!token) return Response.json({ error: "Mercado Pago não configurado" }, { status: 500 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: ws } = await supabaseAdmin
          .from("workshops")
          .select("id, name, slug, provider_type")
          .eq("id", workshopId)
          .maybeSingle();
        if (!ws) return Response.json({ error: "Oficina não encontrada" }, { status: 404 });

        const title = (ws as any).provider_type && (ws as any).provider_type !== "oficina"
          ? `VoltiCar — Anúncio de Serviço (${(ws as any).name})`
          : `VoltiCar — Anúncio de Oficina (${(ws as any).name})`;

        const requestOrigin = new URL(request.url).origin;
        const origin = requestOrigin.startsWith("http://localhost") || requestOrigin.startsWith("http://127.0.0.1")
          ? "https://hub.volticar.com.br"
          : requestOrigin;
        const buildBackUrl = (status: "success" | "failure" | "pending") => {
          const url = new URL(`${origin}/painel`);
          url.searchParams.set("payment", status);
          url.searchParams.set("workshopId", String(ws.id));
          return url.toString();
        };
        const notificationUrl = `${origin}/api/public/mp/webhook`;

        const body = {
          items: [{
            id: String(ws.id),
            title,
            description: "Publicação única, sem renovação automática.",
            quantity: 1,
            currency_id: "BRL",
            unit_price: 39.0,
          }],
          external_reference: `workshop:${ws.id}`,
          metadata: { workshop_id: ws.id, user_id: check.userId },
          back_urls: { success: buildBackUrl("success"), failure: buildBackUrl("failure"), pending: buildBackUrl("pending") },
          auto_return: "approved",
          notification_url: notificationUrl,
          statement_descriptor: "VOLTICAR",
        };

        const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(body),
        });
        const json = await r.json().catch(() => ({} as any));
        if (!r.ok) return Response.json({ error: json?.message || `MP ${r.status}` }, { status: 502 });
        return Response.json({
          preferenceId: json.id as string,
          checkoutUrl: (json.init_point ?? json.sandbox_init_point ?? "") as string,
          publicKey,
        });
      },
    },
  },
});
