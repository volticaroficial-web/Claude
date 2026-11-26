import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { renderUrlset, xmlResponse, type SitemapEntry, STATIC_LASTMOD } from "@/lib/sitemap-entries";
import { listAllModels } from "@/lib/programmatic-seo.functions";

export const Route = createFileRoute("/sitemap-modelos.xml")({
  server: {
    handlers: {
      GET: async () => {
        const entries: SitemapEntry[] = [];
        try {
          const models = await listAllModels();
          for (const m of models) {
            entries.push({
              path: `/carro-eletrico/${m.brand_slug}/${m.model_slug}`,
              changefreq: "monthly",
              priority: "0.6",
              lastmod: STATIC_LASTMOD,
            });
          }
        } catch {
          /* mapa ainda válido sem os modelos */
        }
        return xmlResponse(renderUrlset(entries));
      },
    },
  },
});
