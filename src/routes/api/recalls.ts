import { createFileRoute } from "@tanstack/react-router";

function normalize(value: string | null) {
  return (value ?? "").trim();
}

function mapRecall(r: any) {
  return {
    id: r.id,
    recallNumber: r.recall_number,
    manufacturer: r.manufacturer,
    model: r.model,
    yearStart: r.year_start,
    yearEnd: r.year_end,
    description: r.description,
    reason: r.reason,
    remedy: r.remedy,
    affectedUnits: r.affected_units,
    status: r.status,
    startDate: r.start_date,
    sourceUrl: r.source_url,
  };
}

const CACHE_DAYS = 30;

const TRUSTED_RECALL_HOSTS = ["gov.br", "procon.sp.gov.br", "senatran", "serpro.gov.br"];

function hasTrustedSource(url: string | null) {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return TRUSTED_RECALL_HOSTS.some((allowed) => host.includes(allowed));
  } catch {
    return false;
  }
}

async function fetchFromAI(brand: string, model: string, year: number | null) {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return [];
  const yearTxt = year ? ` ${year}` : "";
  const prompt = `Liste os recalls oficiais brasileiros (SENATRAN/Procon-SP) do veículo: ${brand} ${model}${yearTxt}.
Use apenas dados verificáveis com URL pública (gov.br, procon.sp.gov.br ou site oficial da fabricante).
Responda APENAS com um objeto JSON: {"recalls":[{...}]}.
Cada item: { "recall_number": string|null, "description": string, "reason": string|null, "remedy": string|null, "year_start": number|null, "year_end": number|null, "affected_units": number|null, "status": "em_andamento"|"encerrado", "start_date": "YYYY-MM-DD"|null, "source_url": string|null }.
Máximo 8 itens. Se não houver recall conhecido, retorne {"recalls":[]}.`;

  try {
    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "Você retorna apenas JSON válido sobre recalls oficiais brasileiros de veículos." },
          { role: "user", content: prompt },
        ],
        tools: [{ type: "google_search" }],
        response_format: { type: "json_object" },
      }),
    });
    if (!r.ok) return [];
    const j = await r.json();
    const txt = j?.choices?.[0]?.message?.content ?? "";
    let parsed: any;
    try {
      parsed = JSON.parse(txt);
    } catch {
      const m = txt.match(/\{[\s\S]*\}/);
      parsed = m ? JSON.parse(m[0]) : null;
    }
    const arr = Array.isArray(parsed) ? parsed : parsed?.recalls;
    if (!Array.isArray(arr)) return [];
    return arr.slice(0, 10).filter((x: any) => hasTrustedSource(x.source_url ? String(x.source_url) : null)).map((x: any) => ({
      recall_number: String(x.recall_number ?? `AI-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 64),
      manufacturer: brand,
      model,
      year_start: x.year_start ? Number(x.year_start) : null,
      year_end: x.year_end ? Number(x.year_end) : null,
      description: String(x.description ?? "").slice(0, 1000),
      reason: x.reason ? String(x.reason).slice(0, 1000) : null,
      remedy: x.remedy ? String(x.remedy).slice(0, 1000) : null,
      affected_units: x.affected_units ? Number(String(x.affected_units).replace(/\D/g, "")) || null : null,
      status: x.status === "em_andamento" ? "em_andamento" : "encerrado",
      start_date: x.start_date && /^\d{4}-\d{2}-\d{2}$/.test(x.start_date) ? x.start_date : null,
      source_url: x.source_url ? String(x.source_url).slice(0, 500) : null,
    }));
  } catch {
    return [];
  }
}

export const Route = createFileRoute("/api/recalls")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const brand = normalize(url.searchParams.get("brand"));
        const model = normalize(url.searchParams.get("model"));
        const year = Number(url.searchParams.get("year") || 0) || null;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        async function readCache() {
          let q = supabaseAdmin
            .from("vehicle_recalls")
            .select("id, recall_number, manufacturer, model, year_start, year_end, description, reason, remedy, affected_units, status, start_date, source_url, updated_at")
            .order("start_date", { ascending: false });
          if (brand) q = q.ilike("manufacturer", `%${brand}%`);
          if (model) q = q.ilike("model", `%${model.split(" ")[0]}%`);
          const { data } = await q.limit(20);
          let rows = data ?? [];
          if (year) {
            rows = rows.filter((r: any) => {
              const ys = r.year_start ?? null;
              const ye = r.year_end ?? null;
              return (ys == null || ys <= year) && (ye == null || ye >= year);
            });
          }
          return rows;
        }

        const cached = await readCache();
        const cutoff = Date.now() - CACHE_DAYS * 24 * 3600 * 1000;
        const fresh = cached.length > 0 && cached.every((r: any) => new Date(r.updated_at).getTime() > cutoff);

        if (fresh) return Response.json(cached.map(mapRecall));

        if (brand && model) {
          const aiRows = await fetchFromAI(brand, model, year);
          if (aiRows.length > 0) {
            await supabaseAdmin
              .from("vehicle_recalls")
              .upsert(aiRows.map((r) => ({ ...r, updated_at: new Date().toISOString() })), {
                onConflict: "recall_number",
                ignoreDuplicates: false,
              });
          }
          const refreshed = await readCache();
          return Response.json(refreshed.map(mapRecall));
        }

        return Response.json(cached.map(mapRecall));
      },
    },
  },
});
