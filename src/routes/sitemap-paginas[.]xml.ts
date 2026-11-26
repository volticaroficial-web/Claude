import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { STATIC_PAGES, renderUrlset, xmlResponse } from "@/lib/sitemap-entries";

export const Route = createFileRoute("/sitemap-paginas.xml")({
  server: {
    handlers: {
      GET: async () => xmlResponse(renderUrlset(STATIC_PAGES)),
    },
  },
});
