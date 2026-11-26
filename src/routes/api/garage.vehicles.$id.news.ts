import { createFileRoute } from "@tanstack/react-router";

type NewsItem = {
  title: string;
  link: string;
  source: string;
  pubDate: string;
  description: string;
};

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}
function stripTags(s: string) {
  return decodeEntities(s.replace(/<[^>]+>/g, "")).trim();
}
function pick(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  if (!m) return "";
  const inner = m[1];
  const cdata = inner.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
  return (cdata ? cdata[1] : inner).trim();
}
function parseRss(xml: string, limit = 15): NewsItem[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  return items.slice(0, limit).map((raw) => {
    const title = stripTags(pick(raw, "title"));
    const link = stripTags(pick(raw, "link"));
    const desc = stripTags(pick(raw, "description"));
    const pubDate = stripTags(pick(raw, "pubDate"));
    const source = stripTags(pick(raw, "source")) || (desc.match(/-\s*([^-]+)$/)?.[1]?.trim() ?? "Google News");
    return { title, link, description: desc, pubDate, source };
  }).filter(i => i.title && i.link);
}

async function resolveFinalUrl(url: string): Promise<string> {
  try {
    const r = await fetch(url, { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0" } });
    return r.url || url;
  } catch {
    return url;
  }
}

export const Route = createFileRoute("/api/garage/vehicles/$id/news")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const { getGarageContext } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;

        const { buildVehicleDetails } = await import("@/lib/garage-api-utils.server");
        const details = await buildVehicleDetails(ctx.supabaseAdmin, ctx.vehicle);
        const v = ctx.vehicle as any;
        const brand = v.brand_text || details.brand?.name || "";
        const model = v.model_text || details.model?.name || "";
        const terms = [brand, model].filter(Boolean).join(" ").trim();
        if (!terms) return Response.json({ items: [] });

        const query = encodeURIComponent(`${terms} carro`);
        const url = `https://news.google.com/rss/search?q=${query}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
        try {
          const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 VoltiCar/1.0" } });
          if (!r.ok) return Response.json({ items: [], error: `Falha ao buscar notícias (${r.status})` });
          const xml = await r.text();
          const parsed = parseRss(xml, 12);
          // Resolve Google News redirects in parallel so the link goes directly to the publisher
          const items = await Promise.all(parsed.map(async (it) => {
            const final = await resolveFinalUrl(it.link);
            let host = it.source;
            try { host = new URL(final).hostname.replace(/^www\./, ""); } catch {}
            return { ...it, link: final, source: it.source && it.source !== "Google News" ? it.source : host };
          }));
          return Response.json({ items, query: terms });
        } catch (e: any) {
          return Response.json({ items: [], error: e?.message || "Erro ao buscar notícias" });
        }
      },
    },
  },
});
