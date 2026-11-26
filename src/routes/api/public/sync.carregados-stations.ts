import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { toStationRow, distanceM, DEDUP_RADIUS_M, type CarregadosStation } from "@/lib/carregados/import";

// Importa eletropostos da API pública do carregados.com.br em lotes pequenos.
// A API não expõe coordenadas: o endereço é geocodificado no OpenStreetMap (Nominatim, 1 req/s).
// Postos a menos de 40 m de um já existente (de outra fonte) são ignorados como duplicados.
//   POST /api/public/sync/carregados-stations?state=SP&limit=5&page=1[&city=Campinas]

const Query = z.object({
  state: z.string().regex(/^[A-Za-z]{2}$/).default("SP"),
  city: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(25).default(5),
  page: z.coerce.number().int().min(1).max(4).default(1),
});
export const Route = createFileRoute("/api/public/sync/carregados-stations")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const parsed = Query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
        if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
        const q = parsed.data;

        const listUrl = new URL("https://carregados.com.br/api/public/stations");
        listUrl.searchParams.set("state", q.state);
        if (q.city) listUrl.searchParams.set("city", q.city);
        listUrl.searchParams.set("limit", String(q.limit));
        listUrl.searchParams.set("page", String(q.page));
        const res = await fetch(listUrl, { headers: { "User-Agent": "VoltiCarHub/1.0 (+https://hub.volticar.com.br)", Accept: "application/json" } });
        if (!res.ok) return Response.json({ error: `carregados ${res.status}` }, { status: 502 });
        const list = (await res.json()) as { stations?: CarregadosStation[]; pagination?: unknown };

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { geocodeAddress } = await import("@/lib/carregados/geocode.server");
        const report: Array<{ id: number; name: string; result: string; lat?: number; lng?: number }> = [];

        for (const s of list.stations ?? []) {
          if (!s.address) { report.push({ id: s.id, name: s.name, result: "sem_endereco" }); continue; }
          const coords = await geocodeAddress(s.address, s.city);
          if (!coords) { report.push({ id: s.id, name: s.name, result: "endereco_nao_localizado" }); continue; }
          const row = toStationRow(s, coords);
          if (!row) { report.push({ id: s.id, name: s.name, result: "sem_potencia_informada" }); continue; }

          const d = 0.0006;
          const { data: near } = await supabaseAdmin
            .from("charging_stations")
            .select("id,lat,lng,source,external_id")
            .gte("lat", coords.lat - d).lte("lat", coords.lat + d)
            .gte("lng", coords.lng - d).lte("lng", coords.lng + d);
          const dup = (near ?? []).find((n) =>
            !(n.source === "carregados" && n.external_id === row.external_id) &&
            n.lat != null && n.lng != null && distanceM(coords, { lat: n.lat, lng: n.lng }) <= DEDUP_RADIUS_M);
          if (dup) { report.push({ id: s.id, name: s.name, result: `duplicado_de_${dup.id}` }); continue; }

          const { error } = await supabaseAdmin.from("charging_stations").upsert(row, { onConflict: "source,external_id" });
          report.push({ id: s.id, name: s.name, result: error ? `erro: ${error.message}` : "importado", ...coords });
        }

        return Response.json({ ok: true, pagination: list.pagination, imported: report.filter((r) => r.result === "importado").length, report });
      },
    },
  },
});
