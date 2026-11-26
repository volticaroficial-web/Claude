import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/classificados/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const { vehicaFetch, mapVehicaToVeiculo, enrichWhatsapp } = await import("@/lib/vehica.server");
          // Vehica /cars doesn't expose direct /cars/{id}. Fetch by include filter.
          const data = await vehicaFetch({ per_page: 200 });
          const id = Number(params.id);
          const found = (data.results || []).find((c: any) => c.id === id || c.slug === params.id);
          if (!found) return new Response("not found", { status: 404 });
          const [veiculo] = await enrichWhatsapp([mapVehicaToVeiculo(found)]);
          return Response.json(veiculo, {
            headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" },
          });
        } catch (e: any) {
          return new Response(e?.message || "error", { status: 500 });
        }
      },
    },
  },
});
