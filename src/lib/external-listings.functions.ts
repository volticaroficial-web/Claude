import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const inputSchema = z.object({
  profile: z.string().trim().min(1).max(300),
});

function txAttr(attrs: any[], name: string): string | null {
  const a = attrs.find((x: any) => (x?.name || "").toLowerCase() === name.toLowerCase());
  if (!a) return null;
  const v = a.value;
  if (Array.isArray(v) && v[0]?.name) return String(v[0].name);
  if (typeof v === "string" || typeof v === "number") return String(v);
  return null;
}

function extractPrice(attrs: any[]): number | null {
  const a = attrs.find((x: any) => /pre[çc]o|valor/i.test(x?.name || ""));
  if (!a) return null;
  const v = a.value;
  if (typeof v === "number") return v;
  if (v && typeof v === "object") {
    for (const x of Object.values(v)) {
      if (typeof x === "number") return x;
      if (typeof x === "string" && /^\d/.test(x)) {
        const n = Number(String(x).replace(/[^\d.]/g, ""));
        if (Number.isFinite(n)) return n;
      }
    }
  }
  return null;
}

export const linkVolticarProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data, context }) => {
    // 1. extract slug from URL or raw input
    let slug = data.profile.trim();
    const m = slug.match(/\/author\/([^/?#]+)/i);
    if (m) slug = m[1];
    slug = slug.replace(/^@/, "").replace(/\/+$/, "").toLowerCase();
    if (!/^[a-z0-9-_.]+$/.test(slug)) {
      throw new Error("Perfil inválido. Use o link do tipo https://volticar.com.br/author/seu-usuario/");
    }

    // 2. get current user's email
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: u } = await supabaseAdmin
      .from("users")
      .select("email")
      .eq("auth_user_id", context.userId)
      .maybeSingle();
    const email = u?.email;
    if (!email) throw new Error("E-mail do usuário não encontrado.");

    // 3. resolve slug -> author id
    const userRes = await fetch(`https://volticar.com.br/wp-json/wp/v2/users?slug=${encodeURIComponent(slug)}`);
    if (!userRes.ok) throw new Error(`Não consegui consultar o volticar.com.br (HTTP ${userRes.status}).`);
    const usersArr = (await userRes.json()) as Array<{ id: number; name: string; slug: string }>;
    if (!Array.isArray(usersArr) || usersArr.length === 0) {
      throw new Error("Perfil não encontrado no volticar.com.br. Confira o link do seu autor.");
    }
    const author = usersArr[0];

    // 4. get this author's car IDs
    const carsRes = await fetch(`https://volticar.com.br/wp-json/wp/v2/cars?author=${author.id}&per_page=100&_fields=id`);
    if (!carsRes.ok) throw new Error(`Erro ao listar anúncios (HTTP ${carsRes.status}).`);
    const carIds = ((await carsRes.json()) as Array<{ id: number }>).map((c) => c.id);
    if (carIds.length === 0) {
      return { authorId: author.id, authorName: author.name, count: 0 };
    }

    // 5. pull enriched Vehica data (paged) and index by id
    const all: any[] = [];
    for (let page = 1; page <= 5; page++) {
      const r = await fetch(`https://volticar.com.br/wp-json/vehica/v1/cars?per_page=100&page=${page}`);
      if (!r.ok) break;
      const d = (await r.json()) as { results?: any[] };
      const list = d.results || [];
      all.push(...list);
      if (list.length < 100) break;
    }
    const byId = new Map<number, any>(all.map((c) => [c.id, c]));

    // 6. map and upsert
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

    if (rows.length > 0) {
      // Importação de anúncios que o usuário JÁ tinha no site principal:
      // não gera aviso de "novo anúncio" (nem para o admin, nem para usuários).
      // Avisos de anúncio novo saem apenas na sincronização periódica, para
      // anúncios publicados nas últimas 48h.
      const { error } = await supabaseAdmin
        .from("external_listings")
        .upsert(rows, { onConflict: "source,wp_id" });
      if (error) throw new Error(error.message);
    }

    return { authorId: author.id, authorName: author.name, count: rows.length };
  });
