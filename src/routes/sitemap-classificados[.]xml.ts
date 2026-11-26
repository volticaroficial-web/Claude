import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { renderUrlset, xmlResponse, type SitemapEntry, STATIC_LASTMOD } from "@/lib/sitemap-entries";
import { listListingSlugs, listListingCities } from "@/lib/listing-seo.functions";

export const Route = createFileRoute("/sitemap-classificados.xml")({
  server: {
    handlers: {
      GET: async () => {
        const entries: SitemapEntry[] = [];
        try {
          const cities = await listListingCities();
          for (const c of cities) {
            entries.push({
              path: `/comprar-carro-eletrico/${c.slug}`,
              changefreq: "daily",
              priority: "0.8",
              lastmod: STATIC_LASTMOD,
            });
          }
        } catch {
          /* segue sem cidades */
        }
        try {
          const listings = await listListingSlugs();
          for (const l of listings) {
            entries.push({
              path: `/classificados/${l.slug || l.id}`,
              changefreq: "weekly",
              priority: "0.7",
              lastmod: STATIC_LASTMOD,
            });
          }
        } catch {
          /* segue sem anúncios */
        }
        return xmlResponse(renderUrlset(entries));
      },
    },
  },
});
