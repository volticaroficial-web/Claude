import { createFileRoute } from "@tanstack/react-router";
import { toStationRow, distanceM, DEDUP_RADIUS_M } from "@/lib/carregados/import";
import { initialTiles, needsSplit, splitTile, fromDetail, isBrazil, DAILY_IMPORT, type Tile } from "@/lib/carregados/sweep";

// Rotina diária: descobre postos por áreas do mapa e importa até 25 novos por dia.
// Ao terminar todas as áreas, recomeça o ciclo para achar postos instalados depois.
const UA = "VoltiCarHub/1.0 (+https://hub.volticar.com.br)";
const API = "https://carregados.com.br/api/public";
const TILES_PER_RUN = 15;

async function getJson(url: string) {
  await new Promise((r) => setTimeout(r, 2000)); // ritmo educado com o site
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!res.ok) throw new Error(`carregados ${res.status}`);
  return (await res.json()) as Record<string, any>;
}

async function authorized(request: Request) {
  const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
  if ((await authenticateCronRequest(request)) === null) return true;
  const { isAuthorizedHook } = await import("@/lib/cron-auth.server");
  return isAuthorizedHook(request);
}

export const Route = createFileRoute("/api/public/sync/carregados-daily")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await authorized(request))) return new Response("unauthorized", { status: 401 });
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const { geocodeAddress } = await import("@/lib/carregados/geocode.server");
        const log: string[] = [];

        // 1) Primeira execução: cria a grade do Brasil.
        const { count: tileCount } = await db.from("carregados_sync_tiles").select("id", { count: "exact", head: true });
        if (!tileCount) await db.from("carregados_sync_tiles").insert(initialTiles());

        // 2) Descoberta: lê algumas áreas pendentes e enfileira os postos (sem duplicar).
        const { data: tiles } = await db.from("carregados_sync_tiles").select("*").eq("status", "pending").order("id").limit(TILES_PER_RUN);
        let discovered = 0;
        for (const t of tiles ?? []) {
          try {
            const base = `${API}/stations/map?north=${t.north}&south=${t.south}&east=${t.east}&west=${t.west}&limit=25`;
            const first = await getJson(`${base}&page=1`);
            const total = Number(first["pagination"]?.total ?? 0);
            if (needsSplit(t as Tile, total)) {
              await db.from("carregados_sync_tiles").upsert(splitTile(t as Tile).map((p) => ({ ...p, cycle: t.cycle })), { onConflict: "north,south,east,west" });
              await db.from("carregados_sync_tiles").update({ status: "split", last_total: total, last_scanned_at: new Date().toISOString() }).eq("id", t.id);
              continue;
            }
            const ids: string[] = (first["stations"] ?? []).map((s: any) => String(s.id));
            for (let p = 2; first["pagination"]?.hasMore && p <= 4 && ids.length < total; p++) {
              const pg = await getJson(`${base}&page=${p}`);
              ids.push(...(pg["stations"] ?? []).map((s: any) => String(s.id)));
              if (!pg["pagination"]?.hasMore) break;
            }
            if (ids.length) {
              const { data: ins } = await db.from("carregados_crawl_queue").upsert(ids.map((url) => ({ url })), { onConflict: "url", ignoreDuplicates: true }).select("id");
              discovered += ins?.length ?? 0;
            }
            await db.from("carregados_sync_tiles").update({ status: "done", last_total: total, last_scanned_at: new Date().toISOString() }).eq("id", t.id);
          } catch (e) {
            log.push(`area ${t.id}: ${(e as Error).message}`);
            break; // para no primeiro erro (ex.: limite do site) e tenta amanhã
          }
        }

        // 3) Importação: até 25 postos da fila.
        const { data: queue } = await db.from("carregados_crawl_queue").select("id,url,attempts").eq("status", "pending").lt("attempts", 3).order("id").limit(DAILY_IMPORT * 4);
        const result: Record<string, number> = { importado: 0, ja_existia: 0, duplicado: 0, sem_dados: 0, erro: 0 };
        let worked = 0;
        for (const q of queue ?? []) {
          if (worked >= DAILY_IMPORT) break;
          const mark = (status: string, extra: Record<string, unknown> = {}) =>
            db.from("carregados_crawl_queue").update({ status, attempts: q.attempts + 1, last_attempt_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...extra }).eq("id", q.id);
          try {
            const { data: known } = await db.from("charging_stations").select("id").eq("source", "carregados").eq("external_id", q.url).maybeSingle();
            if (known) { await mark("completed", { station_id: null }); result["ja_existia"]!++; continue; }
            const s = fromDetail(await getJson(`${API}/stations/${q.url}`));
            if (s && !isBrazil(s.country)) { await mark("failed", { error_message: "fora_do_brasil" }); continue; }
            worked++;
            if (!s?.address) { await mark("failed", { error_message: "sem_endereco" }); result["sem_dados"]!++; continue; }
            const coords = await geocodeAddress(s.address, s.city);
            if (!coords) { await mark("failed", { error_message: "endereco_nao_localizado" }); result["sem_dados"]!++; continue; }
            const row = toStationRow(s, coords);
            if (!row) { await mark("failed", { error_message: "sem_potencia_informada" }); result["sem_dados"]!++; continue; }
            const d = 0.0006;
            const { data: near } = await db.from("charging_stations").select("id,lat,lng")
              .gte("lat", coords.lat - d).lte("lat", coords.lat + d).gte("lng", coords.lng - d).lte("lng", coords.lng + d);
            if ((near ?? []).some((n) => n.lat != null && n.lng != null && distanceM(coords, { lat: n.lat, lng: n.lng }) <= DEDUP_RADIUS_M)) {
              await mark("duplicate"); result["duplicado"]!++; continue;
            }
            const { error } = await db.from("charging_stations").upsert(row, { onConflict: "source,external_id" });
            if (error) throw new Error(error.message);
            await mark("completed"); result["importado"]!++;
          } catch (e) {
            const msg = (e as Error).message;
            await mark("pending", { error_message: msg.slice(0, 300) }); result["erro"]!++;
            if (msg.includes("429")) break;
          }
        }

        // 4) Fim do ciclo: sem áreas nem fila pendentes, recomeça a varredura.
        const [{ count: pendTiles }, { count: pendQueue }] = await Promise.all([
          db.from("carregados_sync_tiles").select("id", { count: "exact", head: true }).eq("status", "pending"),
          db.from("carregados_crawl_queue").select("id", { count: "exact", head: true }).eq("status", "pending").lt("attempts", 3),
        ]);
        let newCycle = false;
        if (!pendTiles && !pendQueue) {
          const { data: max } = await db.from("carregados_sync_tiles").select("cycle").order("cycle", { ascending: false }).limit(1).maybeSingle();
          await db.from("carregados_sync_tiles").update({ status: "pending", cycle: (max?.cycle ?? 1) + 1 }).eq("status", "done");
          newCycle = true;
        }

        return Response.json({ ok: true, discovered, ...result, pendingAreas: pendTiles ?? 0, pendingQueue: pendQueue ?? 0, newCycle, log });
      },
    },
  },
});
