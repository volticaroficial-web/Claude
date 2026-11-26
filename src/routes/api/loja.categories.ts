import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/loja/categories")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { wcFetch } = await import("@/lib/wc.server");
          const cats = await wcFetch<any[]>("/products/categories", { per_page: 100, hide_empty: "true" });
          return Response.json(
            cats.map((c: any) => ({ id: c.id, name: c.name, slug: c.slug, count: c.count }))
          );
        } catch (e: any) {
          return Response.json([], { status: 200 });
        }
      },
    },
  },
});
