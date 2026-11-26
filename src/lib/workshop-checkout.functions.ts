import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Creates a Mercado Pago Checkout Pro preference for paying for a workshop ad.
// Uses the MP REST API directly (the official SDK is Node-heavy and unreliable
// on the Worker runtime).
export const createWorkshopCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { workshopId: number; returnUrl?: string }) => d)
  .handler(async ({ data, context }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    const publicKey = process.env.MP_PUBLIC_KEY ?? "";
    if (!token) throw new Error("Mercado Pago não configurado (MP_ACCESS_TOKEN ausente)");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: ws, error: wsErr } = await supabaseAdmin
      .from("workshops")
      .select("id, name, slug, provider_type")
      .eq("id", data.workshopId)
      .maybeSingle();
    if (wsErr) throw new Error(wsErr.message);
    if (!ws) throw new Error("Oficina não encontrada");

    const title = (ws as any).provider_type && (ws as any).provider_type !== "oficina"
      ? `VoltiCar — Anúncio de Serviço (${(ws as any).name})`
      : `VoltiCar — Anúncio de Oficina (${(ws as any).name})`;

    const backBase = (() => {
      const raw = data.returnUrl || "https://hub.volticar.com.br/painel";
      try {
        const url = new URL(raw);
        if (url.protocol !== "https:" || ["localhost", "127.0.0.1"].includes(url.hostname)) {
          return "https://hub.volticar.com.br/painel";
        }
        return url.toString();
      } catch {
        return "https://hub.volticar.com.br/painel";
      }
    })();
    const buildBackUrl = (status: "success" | "failure" | "pending") => {
      try {
        const url = new URL(backBase);
        url.searchParams.set("payment", status);
        url.searchParams.set("workshopId", String(ws.id));
        return url.toString();
      } catch {
        return backBase;
      }
    };
    const origin = (() => {
      try { return new URL(backBase).origin; } catch { return "https://hub.volticar.com.br"; }
    })();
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
      metadata: { workshop_id: ws.id, user_id: context.userId },
      back_urls: { success: buildBackUrl("success"), failure: buildBackUrl("failure"), pending: buildBackUrl("pending") },
      auto_return: "approved",
      notification_url: notificationUrl,
      statement_descriptor: "VOLTICAR",
    };

    const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    const json = await r.json().catch(() => ({} as any));
    if (!r.ok) {
      const msg = json?.message || json?.error || `Mercado Pago retornou ${r.status}`;
      throw new Error(msg);
    }
    return {
      preferenceId: json.id as string,
      checkoutUrl: (json.init_point ?? json.sandbox_init_point ?? "") as string,
      publicKey,
    };
  });
