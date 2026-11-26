import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Item = { title: string; quantity: number; unit_price: number; currency_id?: string };

export const createMpPreference = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    items: Item[];
    externalReference?: string;
    metadata?: Record<string, unknown>;
    backUrl?: string;
  }) => d)
  .handler(async ({ data, context }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) throw new Error("MP_ACCESS_TOKEN ausente");
    const { MercadoPagoConfig, Preference } = await import("mercadopago");
    const client = new MercadoPagoConfig({ accessToken: token });
    const pref = new Preference(client);
    const backUrl = data.backUrl || "https://hub.volticar.com.br/meu-painel";
    const res = await pref.create({
      body: {
        items: data.items.map((i, idx) => ({
          id: String(idx),
          title: i.title,
          quantity: i.quantity,
          unit_price: i.unit_price,
          currency_id: i.currency_id || "BRL",
        })),
        external_reference: data.externalReference,
        metadata: { ...(data.metadata || {}), userId: context.userId },
        back_urls: { success: backUrl, failure: backUrl, pending: backUrl },
        auto_return: "approved",
        notification_url: `${process.env.SUPABASE_URL?.replace("supabase.co", "lovable.app") ?? ""}/api/public/mp/webhook`,
      },
    });
    return { id: res.id, init_point: res.init_point, sandbox_init_point: res.sandbox_init_point };
  });

export const getMpPublicKey = createServerFn({ method: "GET" }).handler(async () => {
  return { publicKey: process.env.MP_PUBLIC_KEY || "" };
});
