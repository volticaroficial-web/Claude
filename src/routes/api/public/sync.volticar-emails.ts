import { createFileRoute } from "@tanstack/react-router";

// Sync external_listings.owner_email with the REAL author email pulled from
// volticar.com.br via WordPress Application Password (admin).
//
// Auth: header `apikey` must equal SUPABASE_PUBLISHABLE_KEY (cron / manual).
// Idempotent: upsert on (source, wp_id).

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

export const Route = createFileRoute("/api/public/sync/volticar-emails")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const lovableKey = process.env.LOVABLE_API_KEY;
        const wpKey = process.env.WORDPRESS_API_KEY;
        if (!lovableKey || !wpKey) {
          return Response.json({ error: "WordPress connector not linked (missing LOVABLE_API_KEY / WORDPRESS_API_KEY)" }, { status: 500 });
        }
        const GW = "https://connector-gateway.lovable.dev/wordpress";
        const gwHeaders = { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": wpKey };

        // 1. Pull all cars (paged) from Vehica enriched endpoint
        const allCars: any[] = [];
        for (let page = 1; page <= 20; page++) {
          const r = await fetch(`${WP}/wp-json/vehica/v1/cars?per_page=100&page=${page}`);
          if (!r.ok) break;
          const d = (await r.json()) as { results?: any[] };
          const list = d.results || [];
          allCars.push(...list);
          if (list.length < 100) break;
        }

        // 2. Pull author ids (and publish date) in batches via wp/v2/cars through gateway
        const carAuthor = new Map<number, number>();
        const carPublishedAt = new Map<number, number>();
        let firstAuthErr: { status: number; body: string } | null = null;
        for (let page = 1; page <= 50; page++) {
          const r = await fetch(
            `${GW}/cars?per_page=100&page=${page}&_fields=id,author,date_gmt&status=publish`,
            { headers: gwHeaders },
          );
          if (!r.ok) {
            if (!firstAuthErr) firstAuthErr = { status: r.status, body: (await r.text()).slice(0, 300) };
            break;
          }
          const arr = (await r.json()) as Array<{ id: number; author: number; date_gmt?: string }>;
          if (!Array.isArray(arr) || arr.length === 0) break;
          for (const x of arr) {
            if (x?.id && x?.author) carAuthor.set(x.id, x.author);
            if (x?.id && x?.date_gmt) {
              const t = Date.parse(`${x.date_gmt}Z`);
              if (Number.isFinite(t)) carPublishedAt.set(x.id, t);
            }
          }
          if (arr.length < 100) break;
        }

        // 3. For each unique author, fetch email in parallel (context=edit requires auth)
        const authorEmail = new Map<number, string>();
        const uniqueAuthors = Array.from(new Set(carAuthor.values()));
        // Em fila, com pausa curta e parada no primeiro erro: evita rajadas de
        // acessos com login que o Solid Security trata como ataque.
        for (const aid of uniqueAuthors) {
          try {
            const r = await fetch(`${GW}/users/${aid}?context=edit&_fields=id,email`, { headers: gwHeaders });
            if (!r.ok) {
              if (r.status === 404) continue;
              console.error(`[sync] parada em autores: ${aid} -> ${r.status}`);
              break;
            }
            const j = (await r.json()) as { id: number; email?: string };
            if (j?.email) authorEmail.set(aid, j.email.toLowerCase());
          } catch { break; }
          await new Promise((res) => setTimeout(res, 300));
        }

        // 4. Build rows + upsert
        const rows = allCars
          .map((c) => {
            const aid = carAuthor.get(c.id);
            const email = aid ? authorEmail.get(aid) : null;
            if (!email) return null;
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
              owner_wp_user_id: aid!,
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

        // Dedupe by wp_id (Vehica pagination can repeat ids)
        const dedup = new Map<number, any>();
        for (const r of rows) dedup.set(r.wp_id, r);
        const uniqueRows = Array.from(dedup.values());

        let newListings: any[] = [];
        if (uniqueRows.length > 0) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const ids = uniqueRows.map((r) => r.wp_id);
          const { data: existing } = await supabaseAdmin
            .from("external_listings")
            .select("wp_id")
            .eq("source", "vehica")
            .in("wp_id", ids);
          const known = new Set((existing || []).map((e: any) => e.wp_id));
          // Só avisa o admin sobre anúncios PUBLICADOS agora (últimas 48h).
          // Anúncios antigos que chegam numa primeira sincronização não geram e-mail.
          const RECENT_MS = 48 * 60 * 60 * 1000;
          const now = Date.now();
          newListings = uniqueRows.filter((r) => {
            if (known.has(r.wp_id)) return false;
            const publishedAt = carPublishedAt.get(r.wp_id);
            return publishedAt != null && now - publishedAt <= RECENT_MS;
          });

          const { error } = await supabaseAdmin
            .from("external_listings")
            .upsert(uniqueRows, { onConflict: "source,wp_id" });
          if (error) return Response.json({ error: error.message }, { status: 500 });

          if (newListings.length > 0) {
            const { notifyAdmin } = await import("@/lib/admin-notify.server");
            for (const r of newListings) {
              await notifyAdmin({
                kind: "listing_created",
                title: r.title,
                details: {
                  Marca: r.brand,
                  Modelo: r.model,
                  Ano: r.year,
                  KM: r.km,
                  Cor: r.color,
                  Sistema: r.sistema,
                  Cidade: r.cidade,
                  "Preço": r.price ? `R$ ${Number(r.price).toLocaleString("pt-BR")}` : null,
                  Vendedor: r.owner_email,
                  Link: r.permalink,
                },
              });
            }
          }
        }

        // Atualiza a cópia dos Classificados e, com calma, os WhatsApp dos anunciantes.
        let phonesRefresh: unknown = null;
        try {
          const { refreshVehicaDefault } = await import("@/lib/vehica.server");
          await refreshVehicaDefault().catch(() => {});
          const { refreshStaleVehicaKeys } = await import("@/lib/vehica.server");
          await refreshStaleVehicaKeys().catch(() => {});
          const { refreshSellerPhones } = await import("@/lib/vehica-seller.server");
          const sellerIds = allCars.map((c) => Number(c?.user?.id)).filter((n) => Number.isFinite(n));
          phonesRefresh = await refreshSellerPhones(sellerIds, 40);
        } catch (e) {
          console.error("[sync] refresh classificados falhou:", e);
        }

        return Response.json({
          phones_refresh: phonesRefresh,
          ok: true,
          version: "dedup-v2",
          cars_total: allCars.length,
          authors_resolved: authorEmail.size,
          rows_upserted: uniqueRows.length,
          new_listings_notified: newListings.length,
          wp_auth_error: firstAuthErr,
          via: "connector-gateway",
        });
      },
    },
  },
});
