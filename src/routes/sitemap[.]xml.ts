import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { BASE_URL, STATIC_LASTMOD } from "@/lib/sitemap-entries";

const SECTIONS = [
  "/sitemap-paginas.xml",
  "/sitemap-guias.xml",
  "/sitemap-classificados.xml",
  "/sitemap-recarga.xml",
  "/sitemap-modelos.xml",
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...SECTIONS.map((s) =>
            [
              `  <sitemap>`,
              `    <loc>${BASE_URL}${s}</loc>`,
              `    <lastmod>${STATIC_LASTMOD}</lastmod>`,
              `  </sitemap>`,
            ].join("\n"),
          ),
          `</sitemapindex>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
            "Last-Modified": new Date(`${STATIC_LASTMOD}T00:00:00Z`).toUTCString(),
          },
        });
      },
    },
  },
});
