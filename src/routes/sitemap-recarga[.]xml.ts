import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { CHARGING_CITY_PAGES, renderUrlset, xmlResponse } from "@/lib/sitemap-entries";

export const Route = createFileRoute("/sitemap-recarga.xml")({
  server: {
    handlers: {
      GET: async () => xmlResponse(renderUrlset(CHARGING_CITY_PAGES)),
    },
  },
});
