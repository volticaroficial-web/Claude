import { createFileRoute } from "@tanstack/react-router";

// Sincroniza eletropostos da base pública da ANEEL (dados abertos).
// Fonte: https://dadosabertos.aneel.gov.br/dataset/registro-de-eletropostos
// Estratégia: descobre a URL do CSV via CKAN API, baixa, parseia e faz upsert
// em charging_stations usando (source='aneel', external_id=IdeEstacaoRecarga).
//
// Segurança: header `apikey` = SUPABASE_PUBLISHABLE_KEY (mesmo padrão do sync OCM).
//
// Uso:
//   POST /api/public/sync/aneel-stations           (sync completo)
//   POST /api/public/sync/aneel-stations?limit=500 (teste rápido)

const CKAN_BASE = "https://dadosabertos.aneel.gov.br/api/3/action";
// termos de busca em ordem de preferência (a ANEEL renomeia datasets)
const SEARCH_TERMS = ["eletroposto", "recarga+veiculo+eletrico", "posto+recarga"];

// Nomes possíveis de colunas (a ANEEL renomeia entre versões — tentamos várias)
const COL = {
  id: ["IdeEstacaoRecarga", "IdeEstacao", "IdEstacao"],
  name: ["DscMarcaEstacao", "DscModeloEstacao", "DscRazaoSocial", "DscTitularidade"],
  operator: ["DscTitularidade", "DscRazaoSocial"],
  address: ["DscEndereco", "NomEndereco"],
  neighborhood: ["NomBairro"],
  city: ["NomLocalidade", "NomMunicipio", "DscMunicipio"],
  state: ["SigUf", "SigUF"],
  lat: ["NumLatitude", "Latitude"],
  lng: ["NumLongitude", "Longitude"],
  power: ["DscPotencia", "NumPotencia", "PotenciaKW"],
  connector: ["DscTipoConector", "DscConector", "TipoConector"],
  activation: ["DthAtivacao", "DatAtivacao"],
} as const;

function pick(row: Record<string, string>, keys: readonly string[]): string {
  for (const k of keys) {
    const v = row[k];
    if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
  }
  return "";
}

function toNumber(s: string): number | null {
  if (!s) return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function normConnector(s: string): string {
  const lower = s.toLowerCase();
  if (lower.includes("ccs")) return "CCS2";
  if (lower.includes("chademo")) return "CHAdeMO";
  if (lower.includes("type 2") || lower.includes("tipo 2") || lower.includes("mennekes")) return "Tipo 2";
  if (lower.includes("type 1") || lower.includes("tipo 1") || lower.includes("j1772")) return "Tipo 1";
  if (lower.includes("tesla")) return "Tesla";
  if (lower.includes("gb/t") || lower.includes("gbt")) return "GB/T";
  return s || "Outro";
}

// Parser CSV simples com suporte a aspas e separador configurável
function parseCsv(text: string, sep = ";"): Record<string, string>[] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === sep) { cur.push(field); field = ""; }
      else if (c === "\n") { cur.push(field); rows.push(cur); cur = []; field = ""; }
      else if (c === "\r") { /* skip */ }
      else field += c;
    }
  }
  if (field.length > 0 || cur.length > 0) { cur.push(field); rows.push(cur); }
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.trim());
  return rows.slice(1)
    .filter((r) => r.length > 1)
    .map((r) => {
      const obj: Record<string, string> = {};
      header.forEach((h, idx) => { obj[h] = (r[idx] ?? "").trim(); });
      return obj;
    });
}

export const Route = createFileRoute("/api/public/sync/aneel-stations")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const url = new URL(request.url);
        const limit = Number(url.searchParams.get("limit") ?? "0") || 0;

        // 1) Descobre um dataset com CSV usando package_search (self-healing se ANEEL renomear)
        type Resource = { url: string; format?: string; name?: string; last_modified?: string };
        let csv: Resource | undefined;
        let searchedTerm = "";
        for (const term of SEARCH_TERMS) {
          const r = await fetch(`${CKAN_BASE}/package_search?q=${term}&rows=20`);
          if (!r.ok) continue;
          const j = (await r.json()) as { result?: { results?: Array<{ resources?: Resource[] }> } };
          const all: Resource[] = (j.result?.results ?? []).flatMap((p) => p.resources ?? []);
          csv = all
            .filter((x) => (x.format ?? "").toUpperCase() === "CSV" || x.url?.toLowerCase().endsWith(".csv"))
            .sort((a, b) => (b.last_modified ?? "").localeCompare(a.last_modified ?? ""))[0];
          if (csv) { searchedTerm = term; break; }
        }
        if (!csv) return Response.json({
          error: "Nenhum CSV de eletropostos encontrado no CKAN da ANEEL",
          hint: "A ANEEL pode ter removido/renomeado o dataset. Verifique https://dadosabertos.aneel.gov.br",
        }, { status: 502 });

        // 2) Baixa CSV
        const csvRes = await fetch(csv.url);
        if (!csvRes.ok) return Response.json({ error: `Download CSV ${csvRes.status}` }, { status: 502 });
        const csvText = await csvRes.text();
        const sep = csvText.split("\n")[0].includes(";") ? ";" : ",";
        const parsed = parseCsv(csvText, sep);

        // 3) Mapeia linhas -> rows
        const rows = parsed
          .map((r) => {
            const id = pick(r, COL.id);
            const lat = toNumber(pick(r, COL.lat));
            const lng = toNumber(pick(r, COL.lng));
            if (!id || lat === null || lng === null) return null;
            const power = toNumber(pick(r, COL.power)) ?? 0;
            const operator = pick(r, COL.operator);
            const nameParts = [pick(r, COL.name), operator].filter(Boolean);
            const name = (nameParts[0] || "Eletroposto ANEEL").slice(0, 200);
            const city = pick(r, COL.city).slice(0, 100) || "Não informada";
            const state = pick(r, COL.state).toUpperCase().slice(0, 2) || "BR";
            const address = [pick(r, COL.address), pick(r, COL.neighborhood)]
              .filter(Boolean).join(", ").slice(0, 300) || "Endereço não informado";
            return {
              name,
              description: null,
              lat,
              lng,
              address,
              city,
              state,
              power_kw: power > 0 ? power : 7.4,
              connector_type: normConnector(pick(r, COL.connector)),
              price_type: "desconhecido",
              status: "available",
              is_verified: true,
              is_public: true,
              submitted_by_type: "system",
              network: operator || null,
              source: "aneel",
              external_id: id,
              last_synced_at: new Date().toISOString(),
              last_verified_at: pick(r, COL.activation) || new Date().toISOString(),
            };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);

        const finalRows = limit > 0 ? rows.slice(0, limit) : rows;

        // 4) Upsert em lotes
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        let upserted = 0;
        let errors = 0;
        const CHUNK = 200;
        for (let i = 0; i < finalRows.length; i += CHUNK) {
          const chunk = finalRows.slice(i, i + CHUNK);
          const { error, count } = await supabaseAdmin
            .from("charging_stations")
            .upsert(chunk, { onConflict: "source,external_id", count: "exact" });
          if (error) { console.error("[sync aneel] chunk error:", error.message); errors += chunk.length; }
          else upserted += count ?? chunk.length;
        }

        return Response.json({
          ok: true,
          searchedTerm,
          resource: csv.url,
          parsed: parsed.length,
          mapped: rows.length,
          upserted,
          errors,
        });
      },
    },
  },
});
