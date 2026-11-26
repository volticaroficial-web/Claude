import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/loja/products/$id/variations")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const { wcFetch } = await import("@/lib/wc.server");
          const variations = await wcFetch<any[]>(`/products/${params.id}/variations`, { per_page: 100 });
          return Response.json(
            variations.map((v: any) => ({
              id: v.id,
              price: v.price ? Number(v.price) : null,
              regularPrice: v.regular_price ? Number(v.regular_price) : null,
              salePrice: v.sale_price ? Number(v.sale_price) : null,
              inStock: v.stock_status === "instock",
              stockQuantity: v.stock_quantity ?? null,
              attributes: (v.attributes || []).map((a: any) => ({
                slug: a.slug || a.name || "",
                name: a.name || a.slug || "",
                option: a.option,
              })),
            }))
          );
        } catch (e: any) {
          return Response.json([], { status: 200 });
        }
      },
    },
  },
});
