import { createFileRoute } from "@tanstack/react-router";

type ManualRow = {
  brand: string;
  model: string;
  version: string | null;
  year: number | null;
  manualUrl: string | null;
  pdfUrl: string | null;
  title: string | null;
  source: string | null;
  notFound: boolean;
};

function mapRow(r: any): ManualRow {
  return {
    brand: r.brand,
    model: r.model,
    version: r.version,
    year: r.year,
    manualUrl: r.manual_url,
    pdfUrl: r.pdf_url,
    title: r.title,
    source: r.source,
    notFound: r.not_found,
  };
}

async function searchManualWithAI(brand: string, model: string, version: string, year: number | null) {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null;
  const yearTxt = year ? ` ${year}` : "";
  const versionTxt = version ? ` ${version}` : "";
  const prompt = `Encontre o link DIRETO do PDF do MANUAL DO PROPRIETÁRIO oficial do veículo: ${brand} ${model}${versionTxt}${yearTxt} (mercado Brasil, ou versão internacional em português/inglês se não houver versão brasileira).

Prefira URLs que terminam em .pdf hospedadas em domínio oficial da fabricante (ex: byd.com, toyota.com.br, vw.com.br, hyundai.com.br, kia.com, volvocars.com, bmw.com.br, chevrolet.com.br, jeep.com.br, fiat.com.br, peugeot.com.br, renault.com.br, gwm.com.br, gac.com.br, etc).

Se NÃO houver PDF direto, retorne a página oficial específica do manual (não a home do proprietário).

Responda APENAS com JSON: {"pdf_url": "https://...pdf"|null, "manual_url": "https://...", "title": "Manual do Proprietário ${brand} ${model}${yearTxt}", "source": "dominio.com"}`;

  try {
    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "Você é um assistente que encontra manuais oficiais de veículos. Retorne apenas JSON válido com URLs reais e verificáveis." },
          { role: "user", content: prompt },
        ],
        tools: [{ type: "google_search" }],
        response_format: { type: "json_object" },
      }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const txt = j?.choices?.[0]?.message?.content ?? "";
    let parsed: any;
    try { parsed = JSON.parse(txt); }
    catch {
      const m = txt.match(/\{[\s\S]*\}/);
      parsed = m ? JSON.parse(m[0]) : null;
    }
    if (!parsed) return null;
    let pdfUrl = parsed.pdf_url && /^https?:\/\//i.test(parsed.pdf_url) ? String(parsed.pdf_url) : null;
    let manualUrl = parsed.manual_url && /^https?:\/\//i.test(parsed.manual_url) ? String(parsed.manual_url) : null;

    // Verify URLs actually exist (Gemini hallucinates PDF paths frequently)
    async function verify(url: string, expectPdf: boolean): Promise<boolean> {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 6000);
        let r = await fetch(url, { method: "HEAD", redirect: "follow", signal: ctrl.signal });
        if (r.status === 405 || r.status === 403) {
          r = await fetch(url, { method: "GET", redirect: "follow", signal: ctrl.signal, headers: { Range: "bytes=0-0" } });
        }
        clearTimeout(t);
        if (!r.ok && r.status !== 206) return false;
        if (expectPdf) {
          const ct = (r.headers.get("content-type") || "").toLowerCase();
          if (!ct.includes("pdf") && !url.toLowerCase().endsWith(".pdf")) return false;
        }
        return true;
      } catch { return false; }
    }
    if (pdfUrl && !(await verify(pdfUrl, true))) pdfUrl = null;
    if (manualUrl && !(await verify(manualUrl, false))) manualUrl = null;
    if (!manualUrl) manualUrl = pdfUrl;
    if (!manualUrl && !pdfUrl) return null;
    return {
      pdf_url: pdfUrl,
      manual_url: manualUrl,
      title: parsed.title ? String(parsed.title).slice(0, 200) : `Manual do Proprietário ${brand} ${model}`,
      source: parsed.source ? String(parsed.source).slice(0, 200) : (manualUrl ? new URL(manualUrl).hostname : null),
    };
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/api/garage/manual")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        const brand = (u.searchParams.get("brand") || "").trim();
        const model = (u.searchParams.get("model") || "").trim();
        const version = (u.searchParams.get("version") || "").trim();
        const yearRaw = u.searchParams.get("year");
        const year = yearRaw ? Number(yearRaw) || null : null;

        if (!brand || !model) {
          return Response.json({ error: "brand and model are required" }, { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Cache lookup
        let cacheQ = supabaseAdmin
          .from("vehicle_manuals")
          .select("*")
          .ilike("brand", brand)
          .ilike("model", model);
        cacheQ = version ? cacheQ.ilike("version", version) : cacheQ.or("version.is.null,version.eq.");
        cacheQ = year ? cacheQ.eq("year", year) : cacheQ.is("year", null);
        const { data: cached } = await cacheQ.maybeSingle();

        // Cache TTL: 90 days for hits, 7 days for not_found
        if (cached) {
          const age = Date.now() - new Date(cached.updated_at).getTime();
          const ttl = cached.not_found ? 7 * 24 * 3600 * 1000 : 90 * 24 * 3600 * 1000;
          if (age < ttl) return Response.json(mapRow(cached));
        }

        const ai = await searchManualWithAI(brand, model, version, year);

        const payload = {
          brand, model,
          version: version || null,
          year: year ?? null,
          manual_url: ai?.manual_url ?? null,
          pdf_url: ai?.pdf_url ?? null,
          title: ai?.title ?? null,
          source: ai?.source ?? null,
          not_found: !ai,
          updated_at: new Date().toISOString(),
        };

        if (cached?.id) {
          await supabaseAdmin.from("vehicle_manuals").update(payload).eq("id", cached.id);
        } else {
          await supabaseAdmin.from("vehicle_manuals").insert(payload);
        }

        return Response.json(mapRow(payload));
      },
    },
  },
});
