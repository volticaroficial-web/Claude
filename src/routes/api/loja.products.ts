import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/loja/products")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { wcFetch, mapProduto } = await import("@/lib/wc.server");
          const u = new URL(request.url);
          const search = u.searchParams.get("search") || undefined;
          const categorySlug = u.searchParams.get("category") || undefined;
          const params: Record<string, string | number | undefined> = {
            per_page: 48,
            status: "publish",
            search,
          };
          if (categorySlug) {
            const cats = await wcFetch<any[]>("/products/categories", { slug: categorySlug, per_page: 1 });
            if (cats?.[0]?.id) params.category = cats[0].id;
          }
          const products = await wcFetch<any[]>("/products", params);
          const results = products.map(mapProduto);
          return Response.json({ total: results.length, results });
        } catch (e: any) {
          return Response.json({ error: e?.message || "Falha", total: 0, results: [] }, { status: 500 });
        }
      },
    },
  },
});
