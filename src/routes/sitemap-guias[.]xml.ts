import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { GUIDE_PAGES, renderUrlset, xmlResponse } from "@/lib/sitemap-entries";

export const Route = createFileRoute("/sitemap-guias.xml")({
  server: {
    handlers: {
      GET: async () => xmlResponse(renderUrlset(GUIDE_PAGES)),
    },
  },
});
