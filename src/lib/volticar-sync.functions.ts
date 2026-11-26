// Importa para o Hub os anúncios que o usuário já tem no site principal
// (volticar.com.br), buscando o autor pelo e-mail da conta autenticada.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const WP = "https://volticar.com.br";

function txAttr(attrs: any[], name: string): string | null {
  const a = attrs?.find?.((x: any) => (x?.name || "").toLowerCase() === name.toLowerCase());
  if (!a) return null;
  const v = a.value;
  if (Array.isArray(v) && v[0]?.name) return String(v[0].name);
  if (typeof v === "string" || typeof v === "number") return String(v);
  return null;
}

function extractPrice(attrs: any[]): number | null {
  const a = attrs?.find?.((x: any) => /pre[çc]o|valor/i.test(x?.name || ""));
  if (!a) return null;
  const v = a.value;
  if (typeof v === "number") return v;
  if (v && typeof v === "object") {
    for (const x of Object.values(v)) {
      if (typeof x === "number") return x as number;
      if (typeof x === "string" && /^\d/.test(x)) {
        const n = Number(String(x).replace(/[^\d.]/g, ""));
        if (Number.isFinite(n)) return n;
      }
    }
  }
  return null;
}

export type VolticarSyncResult = {
  ok: boolean;
  count: number;
  reason?: "no_email" | "no_connector" | "no_account" | "no_listings" | "error";
  items?: Array<{ title: string; permalink: string | null }>;
};

/**
 * Vincula e importa os anúncios do site principal para a conta atual.
 * Silencioso: nunca lança para a UI, sempre devolve um resultado.
 */
export const syncMyVolticarListings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<VolticarSyncResult> => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: profile } = await supabaseAdmin
        .from("users")
        .select("email")
        .eq("auth_user_id", context.userId)
        .maybeSingle();
      const email = (profile as any)?.email?.trim?.().toLowerCase();
      if (!email) return { ok: false, count: 0, reason: "no_email" };

      const lovableKey = process.env["LOVABLE_API_KEY"];
      const wpKey = process.env["WORDPRESS_API_KEY"];
      if (!lovableKey || !wpKey) return { ok: false, count: 0, reason: "no_connector" };
      const GW = "https://connector-gateway.lovable.dev/wordpress";
      const gwHeaders = { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": wpKey };

      // 1. Autor no WordPress com este e-mail
      const uRes = await fetch(
        `${GW}/users?context=edit&per_page=100&search=${encodeURIComponent(email)}&_fields=id,email,name`,
        { headers: gwHeaders },
      );
      if (!uRes.ok) return { ok: false, count: 0, reason: "error" };
      const users = (await uRes.json()) as Array<{ id: number; email?: string; name?: string }>;
      const author = (Array.isArray(users) ? users : []).find(
        (u) => (u.email || "").trim().toLowerCase() === email,
      );
      if (!author) return { ok: true, count: 0, reason: "no_account" };

      // 2. IDs dos anúncios desse autor
      const cRes = await fetch(
        `${GW}/cars?author=${author.id}&per_page=100&status=publish&_fields=id`,
        { headers: gwHeaders },
      );
      if (!cRes.ok) return { ok: false, count: 0, reason: "error" };
      const carIds = ((await cRes.json()) as Array<{ id: number }>).map((c) => c.id);
      if (!carIds.length) return { ok: true, count: 0, reason: "no_listings" };

      // 3. Dados enriquecidos (Vehica)
      const all: any[] = [];
      for (let page = 1; page <= 10; page++) {
        const r = await fetch(`${WP}/wp-json/vehica/v1/cars?per_page=100&page=${page}`);
        if (!r.ok) break;
        const d = (await r.json()) as { results?: any[] };
        const list = d.results || [];
        all.push(...list);
        if (list.length < 100) break;
      }
      const byId = new Map<number, any>(all.map((c) => [c.id, c]));

      const rows = carIds
        .map((id) => {
          const c = byId.get(id);
          if (!c) return null;
          const attrs: any[] = c.attributes || [];
          const gal = attrs.find((a: any) => /galeria|gallery/i.test(a?.name || ""));
          const imgs: string[] = ((gal?.images || []) as any[])
            .map((i: any) => i?.url || i?.thumb)
            .filter(Boolean);
          const locAttr = attrs.find((a: any) => /cidade|localiza/i.test(a?.name || ""));
          const loc = locAttr?.value;
          const cidade =
            loc && typeof loc === "object" && typeof (loc as any).address === "string"
              ? (loc as any).address
              : null;
          const kmRaw = txAttr(attrs, "Quilometragem") || txAttr(attrs, "KM");
          const kmNum = kmRaw ? Number(String(kmRaw).replace(/[^\d]/g, "")) : null;

          return {
            source: "vehica" as const,
            wp_id: c.id as number,
            owner_email: email,
            owner_wp_user_id: author.id,
            title: c.name as string,
            slug: c.slug as string,
            permalink: c.url as string,
            price: extractPrice(attrs),
            status: "publish",
            brand: txAttr(attrs, "Marca"),
            model: txAttr(attrs, "Modelo"),
            year: txAttr(attrs, "Ano/Modelo"),
            km: Number.isFinite(kmNum) ? kmNum : null,
            color: txAttr(attrs, "Cor"),
            sistema: txAttr(attrs, "Sistema"),
            cidade,
            thumbnail: imgs[0] || null,
            images: imgs,
            synced_at: new Date().toISOString(),
          };
        })
        .filter(Boolean) as any[];

      if (!rows.length) return { ok: true, count: 0, reason: "no_listings" };

      const { error } = await supabaseAdmin
        .from("external_listings")
        .upsert(rows, { onConflict: "source,wp_id" });
      if (error) return { ok: false, count: 0, reason: "error" };

      const items = rows.slice(0, 5).map((r) => ({
        title: String(r.title ?? ""),
        permalink: (r.permalink as string) ?? null,
      }));

      // Notificação no sininho — uma única vez por conta.
      try {
        const { data: already } = await supabaseAdmin
          .from("user_notifications")
          .select("id")
          .eq("user_id", context.userId)
          .eq("type", "volticar_listings_found")
          .limit(1);
        if (!already?.length) {
          await supabaseAdmin.from("user_notifications").insert({
            user_id: context.userId,
            type: "volticar_listings_found",
            title:
              rows.length === 1
                ? "Encontramos 1 veículo seu no site da VoltiCar"
                : `Encontramos ${rows.length} veículos seus no site da VoltiCar`,
            body: "Eles já estão no seu painel para você acompanhar.",
            link: "/meu-painel?aba=veiculos",
          });
        }
      } catch {
        /* notificação é opcional */
      }

      return { ok: true, count: rows.length, items };
    } catch {
      return { ok: false, count: 0, reason: "error" };
    }
  });
