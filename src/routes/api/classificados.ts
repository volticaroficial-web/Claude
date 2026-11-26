import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/classificados")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { vehicaFetch, mapVehicaToVeiculo, enrichWhatsapp } = await import("@/lib/vehica.server");
          const u = new URL(request.url);
          const per_page = Math.min(Number(u.searchParams.get("per_page") || 100), 200);
          const sistema = u.searchParams.get("sistema");
          const marca = u.searchParams.get("marca");
          const categoria = u.searchParams.get("categoria");
          const cidade = u.searchParams.get("cidade");
          const estado = u.searchParams.get("estado");

          const params: Record<string, string | number | undefined> = { per_page };
          if (marca && marca !== "Todas") params.marca = marca.toLowerCase();
          if (sistema && sistema !== "Todos") params.sistema = sistema.toLowerCase().replace("é", "e");
          if (categoria && categoria !== "Todos") {
            // Vehica é case/acento-sensível: normaliza "Utilitario" -> "Utilitário"
            const catMap: Record<string, string> = {
              "utilitario": "Utilitário",
              "utilitário": "Utilitário",
              "suv": "SUV",
              "hatchback": "Hatchback",
              "sedan": "Sedan",
              "picape": "Picape",
            };
            params.categoria = catMap[categoria.toLowerCase()] ?? categoria;
          }

          const data = await vehicaFetch(params);
          let results = (data.results || []).map(mapVehicaToVeiculo);

          if (cidade) {
            const c = cidade.toLowerCase();
            results = results.filter((v) => (v.cidade || "").toLowerCase().includes(c));
          }
          if (estado) {
            const e = estado.toLowerCase();
            results = results.filter((v) => (v.estado || "").toLowerCase().includes(e));
          }
          await enrichWhatsapp(results);

          return Response.json(
            { total: data.resultsCount ?? results.length, results },
            { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } },
          );
        } catch (e: any) {
          return Response.json({ error: e?.message || "Falha", total: 0, results: [] }, { status: 500 });
        }
      },
    },
  },
});
