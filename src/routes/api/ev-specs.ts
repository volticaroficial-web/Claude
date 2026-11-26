import { createFileRoute } from "@tanstack/react-router";

const CACHE_DAYS = 90;

type EvSpecs = {
  batteryKwh: number;
  rangeKm: number;
  connectors: string[];
  fastChargeKw: number;
  fastChargeTime: string;
  accel0100: string;
  potenciaKw: number;
  tipo: string;
  nota: string;
  estimated: boolean;
};

const EMPTY: EvSpecs = {
  batteryKwh: 0, rangeKm: 0, connectors: [], fastChargeKw: 0,
  fastChargeTime: "", accel0100: "", potenciaKw: 0, tipo: "", nota: "", estimated: true,
};

function norm(s: string) {
  return s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function cacheKey(brand: string, model: string, year: number | null) {
  return `${norm(brand)}|${norm(model)}|${year ?? 0}`;
}

async function fetchFromAI(brand: string, model: string, year: number | null): Promise<EvSpecs | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null;
  const yearTxt = year ? ` ${year}` : "";
  const prompt = `Forneça a ficha técnica elétrica/híbrida do veículo: ${brand} ${model}${yearTxt} (versão padrão vendida no Brasil).
Responda APENAS um objeto JSON com os campos:
{
  "tipo": "BEV" | "PHEV" | "HEV" | "MHEV",
  "batteryKwh": number (capacidade total da bateria; 0 se desconhecido),
  "rangeKm": number (autonomia elétrica WLTP/PBEV; 0 se desconhecido),
  "fastChargeKw": number (potência máxima DC; 0 se não aplicável),
  "fastChargeTime": string (ex "30 min (10→80%)"; "" se desconhecido ou HEV),
  "potenciaKw": number (potência total do motor em kW; 0 se desconhecido),
  "accel0100": string (ex "7.5 s"; "" se desconhecido),
  "connectors": string[] (ex ["Tipo 2","CCS2"]; [] para HEV),
  "nota": string (observação curta, máximo 120 caracteres; "" se nenhuma)
}
Se o veículo não for elétrico nem híbrido, retorne todos os campos zerados/vazios e tipo "".
Use estimativas razoáveis quando o dado específico não estiver disponível publicamente.`;

  try {
    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "Você retorna apenas JSON válido com fichas técnicas de veículos elétricos e híbridos." },
          { role: "user", content: prompt },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const txt = j?.choices?.[0]?.message?.content ?? "";
    let parsed: any;
    try { parsed = JSON.parse(txt); } catch {
      const m = txt.match(/\{[\s\S]*\}/);
      parsed = m ? JSON.parse(m[0]) : null;
    }
    if (!parsed || typeof parsed !== "object") return null;
    return {
      batteryKwh: Number(parsed.batteryKwh) || 0,
      rangeKm: Number(parsed.rangeKm) || 0,
      fastChargeKw: Number(parsed.fastChargeKw) || 0,
      fastChargeTime: String(parsed.fastChargeTime ?? "").slice(0, 80),
      potenciaKw: Number(parsed.potenciaKw) || 0,
      accel0100: String(parsed.accel0100 ?? "").slice(0, 20),
      connectors: Array.isArray(parsed.connectors) ? parsed.connectors.map((c: any) => String(c).slice(0, 32)).slice(0, 6) : [],
      tipo: String(parsed.tipo ?? "").slice(0, 16),
      nota: String(parsed.nota ?? "").slice(0, 160),
      estimated: true,
    };
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/api/ev-specs")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const brand = (url.searchParams.get("brand") ?? "").trim();
        const model = (url.searchParams.get("model") ?? "").trim();
        const year = Number(url.searchParams.get("year") || 0) || null;
        if (!brand || !model) {
          return Response.json({ specs: null, error: "brand and model required" }, { status: 400 });
        }
        const key = cacheKey(brand, model, year);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: cached } = await supabaseAdmin
          .from("ev_specs_cache")
          .select("specs, updated_at")
          .eq("cache_key", key)
          .maybeSingle();

        const cutoff = Date.now() - CACHE_DAYS * 24 * 3600 * 1000;
        if (cached && new Date(cached.updated_at).getTime() > cutoff) {
          return Response.json({ specs: cached.specs, cached: true });
        }

        const specs = await fetchFromAI(brand, model, year);
        if (!specs) {
          if (cached) return Response.json({ specs: cached.specs, cached: true, stale: true });
          return Response.json({ specs: null });
        }

        await supabaseAdmin.from("ev_specs_cache").upsert({
          cache_key: key,
          brand,
          model,
          year,
          specs: specs as any,
          source: "ai",
          updated_at: new Date().toISOString(),
        }, { onConflict: "cache_key" });

        return Response.json({ specs, cached: false });
      },
    },
  },
});
