import { guides } from "@/content/guias";
import { SEO_CITIES } from "@/lib/programmatic-seo.functions";

export const BASE_URL = "https://hub.volticar.com.br";
// Data de última revisão editorial das páginas estáticas.
export const STATIC_LASTMOD = "2026-09-17";

export interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
  lastmod?: string;
}

export const STATIC_PAGES: SitemapEntry[] = [
  { path: "/", changefreq: "daily", priority: "1.0", lastmod: STATIC_LASTMOD },
  { path: "/oficinas", changefreq: "weekly", priority: "0.9", lastmod: STATIC_LASTMOD },
  { path: "/classificados", changefreq: "daily", priority: "0.9", lastmod: STATIC_LASTMOD },
  { path: "/comprar-carro-eletrico", changefreq: "daily", priority: "0.9", lastmod: STATIC_LASTMOD },
  { path: "/mapa-recarga", changefreq: "weekly", priority: "0.9", lastmod: STATIC_LASTMOD },
  { path: "/recarga", changefreq: "weekly", priority: "0.8", lastmod: STATIC_LASTMOD },
  { path: "/carro-eletrico", changefreq: "weekly", priority: "0.8", lastmod: STATIC_LASTMOD },
  { path: "/guia-recarga", changefreq: "monthly", priority: "0.8", lastmod: STATIC_LASTMOD },
  { path: "/guia", changefreq: "weekly", priority: "0.8", lastmod: STATIC_LASTMOD },
  { path: "/comunidade", changefreq: "weekly", priority: "0.7", lastmod: STATIC_LASTMOD },
  { path: "/baixar", changefreq: "monthly", priority: "0.8", lastmod: STATIC_LASTMOD },
  { path: "/guia-app", changefreq: "monthly", priority: "0.5", lastmod: STATIC_LASTMOD },
  { path: "/app-install", changefreq: "monthly", priority: "0.5", lastmod: STATIC_LASTMOD },
  { path: "/loja", changefreq: "weekly", priority: "0.6", lastmod: STATIC_LASTMOD },
  { path: "/apoiar", changefreq: "monthly", priority: "0.5", lastmod: STATIC_LASTMOD },
  { path: "/sobre", changefreq: "monthly", priority: "0.5", lastmod: STATIC_LASTMOD },
  { path: "/privacidade", changefreq: "yearly", priority: "0.3", lastmod: STATIC_LASTMOD },
  { path: "/termos", changefreq: "yearly", priority: "0.3", lastmod: STATIC_LASTMOD },
];

export const GUIDE_PAGES: SitemapEntry[] = guides.map((g) => ({
  path: `/guia/${g.meta.slug}`,
  changefreq: "monthly",
  priority: "0.7",
  lastmod: g.meta.updatedAt,
}));

export const CHARGING_CITY_PAGES: SitemapEntry[] = SEO_CITIES.map((c) => ({
  path: `/recarga/${c.slug}`,
  changefreq: "weekly",
  priority: "0.7",
  lastmod: STATIC_LASTMOD,
}));

export function renderUrlset(entries: SitemapEntry[]): string {
  const urls = entries.map((e) =>
    [
      `  <url>`,
      `    <loc>${BASE_URL}${e.path}</loc>`,
      e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
      e.priority ? `    <priority>${e.priority}</priority>` : null,
      `  </url>`,
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...urls,
    `</urlset>`,
  ].join("\n");
}

export function xmlResponse(xml: string): Response {
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "Last-Modified": new Date(`${STATIC_LASTMOD}T00:00:00Z`).toUTCString(),
    },
  });
}
