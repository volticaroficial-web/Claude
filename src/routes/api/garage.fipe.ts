import { createFileRoute } from "@tanstack/react-router";

// Real FIPE prices via the public Parallelum FIPE API.
// Strict-match mode: filters by fuel type and version when possible.
// Accepts brandCode/modelCode/yearCode to skip fuzzy matching (when the
// user manually saved the exact FIPE reference for their vehicle).
// Docs: https://deividfortuna.github.io/fipe/

const FIPE_BASE = "https://parallelum.com.br/fipe/api/v1/carros";

type FipeBrand = { codigo: string; nome: string };
type FipeModel = { codigo: number; nome: string };
type FipeYear = { codigo: string; nome: string };
type FipeValue = {
  Valor: string;
  Marca: string;
  Modelo: string;
  AnoModelo: number;
  Combustivel: string;
  CodigoFipe: string;
  MesReferencia: string;
};

const cache = new Map<string, { at: number; data: unknown }>();
const TTL = 1000 * 60 * 60 * 6;

async function fcache<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data as T;
  const data = await fetcher();
  cache.set(key, { at: Date.now(), data });
  return data;
}

async function fipeFetch<T>(path: string): Promise<T> {
  const r = await fetch(`${FIPE_BASE}${path}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) throw new Error(`FIPE ${path} → ${r.status}`);
  return (await r.json()) as T;
}

function norm(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function bestMatch<T extends { nome: string }>(items: T[], query: string, prefer?: string[]): T | null {
  if (!items?.length) return null;
  const q = norm(query);
  if (!q) return null;
  let best: { item: T; score: number } | null = null;
  for (const it of items) {
    const n = norm(it.nome);
    let score = 0;
    if (n === q) score = 1000;
    else if (n.startsWith(q)) score = 500 + q.length;
    else if (n.includes(q)) score = 300 + q.length;
    else {
      const qTokens = q.split(" ");
      const matched = qTokens.filter(t => t && n.includes(t)).length;
      if (matched > 0) score = matched * 50;
    }
    score -= Math.min(20, Math.max(0, n.length - q.length) / 2);
    if (prefer?.length) {
      for (const p of prefer) if (n.includes(p)) score += 200;
    }
    if (!best || score > best.score) best = { item: it, score };
  }
  return best && best.score > 0 ? best.item : null;
}

function priceFromValor(valor: string): number {
  const n = Number(valor.replace(/[^\d,]/g, "").replace(",", "."));
  return Math.round(n);
}

// Filter year-codes by fuel type. Parallelum encodes fuel as the suffix:
// Verificado empiricamente contra a API Parallelum (2026):
//   "-1" gasolina, "-2" álcool, "-3" diesel,
//   "-4" Elétrico, "-5" gás natural (raro),
//   "-6" Híbrido (cobre HEV e PHEV nos datasets atuais).
// Para elétrico/híbrido NÃO caímos em gasolina como fallback — preferimos
// não retornar nada do que mostrar um valor de variante a combustão.
function fuelSuffixesFor(type: string): number[] {
  const t = normalizeType(type);
  if (t === "eletrico") return [4];
  if (t === "phev") return [6, 4];
  if (t === "hibrido") return [6];
  if (t === "gasolina") return [1];
  // desconhecido: tenta todos os combustíveis (usuário digitou marca/modelo livremente)
  return [1, 2, 3, 4, 5, 6];
}

// Normaliza o tipo do modelo (banco usa BEV/HEV/PHEV, front usa eletrico/hibrido/phev).
function normalizeType(type: string | null | undefined): "eletrico" | "hibrido" | "phev" | "gasolina" | "desconhecido" {
  const t = (type || "").toLowerCase().trim();
  if (!t) return "desconhecido";
  if (t === "bev" || t === "eletrico" || t === "elétrico" || t === "ev") return "eletrico";
  if (t === "phev" || t.includes("plug")) return "phev";
  if (t === "hev" || t === "mhev" || t.includes("hibr") || t.includes("hybrid")) return "hibrido";
  return "gasolina";
}

// Remove o prefixo da marca do nome do modelo. No catálogo interno o nome do
// modelo vem como "Fiat Fastback Hybrid", "Renault Kwid E-Tech", "Omoda 5 EV",
// mas na FIPE o modelo NUNCA inclui a marca. Sem isso o matcher perde pontos.
function stripBrandFromModel(model: string, brand: string): string {
  const b = norm(brand);
  const m = norm(model);
  if (b && m.startsWith(b + " ")) return model.slice(model.toLowerCase().indexOf(" ") + 1).trim();
  return model;
}

// Sinônimos para variações comuns entre catálogo interno e FIPE.
// Ex.: "Omoda 5 EV" no catálogo == "E5" na FIPE (Elétrico).
function modelSynonyms(model: string): string[] {
  const out = [model];
  const m = model.trim();
  // "5 EV" / "7 EV" → "E5" / "E7"
  const mEv = m.match(/^(\d+)\s*EV\b/i);
  if (mEv) out.push(`E${mEv[1]}`);
  // "E5" → "5 EV"
  const mE = m.match(/^E(\d+)\b/);
  if (mE) out.push(`${mE[1]} EV`);
  return out;
}

export const Route = createFileRoute("/api/garage/fipe")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);

        // Strict-mode: caller supplied the exact FIPE references.
        const brandCode = u.searchParams.get("brandCode")?.trim() || "";
        const modelCode = u.searchParams.get("modelCode")?.trim() || "";
        const yearCode = u.searchParams.get("yearCode")?.trim() || "";

        if (brandCode && modelCode && yearCode) {
          try {
            const v = await fcache<FipeValue>(
              `val:${brandCode}:${modelCode}:${yearCode}`,
              () => fipeFetch<FipeValue>(`/marcas/${brandCode}/modelos/${modelCode}/anos/${yearCode}`),
            );
            const p = priceFromValor(v.Valor);
            return Response.json({
              brandName: v.Marca,
              modelName: v.Modelo,
              source: "fipe",
              reference: v.MesReferencia,
              prices: [{
                year: v.AnoModelo,
                label: p.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                price: p,
                fipeCode: v.CodigoFipe,
              }],
            });
          } catch (err) {
            return Response.json({ error: (err as Error).message, source: "error", prices: [] }, { status: 502 });
          }
        }

        // Auto-match mode (best effort).
        const brandName = (u.searchParams.get("brand") || "").trim();
        const modelNameRaw = (u.searchParams.get("model") || "").trim();
        const version = (u.searchParams.get("version") || "").trim();
        const year = Number(u.searchParams.get("year")) || new Date().getFullYear();
        const type = normalizeType(u.searchParams.get("type"));

        if (!brandName || !modelNameRaw) {
          return Response.json({ source: "none", prices: [] });
        }

        try {
          const brands = await fcache<FipeBrand[]>("brands", () => fipeFetch<FipeBrand[]>("/marcas"));
          const brand = bestMatch(brands, brandName);
          if (!brand) throw new Error("brand");

          const models = await fcache<{ modelos: FipeModel[]; anos: FipeYear[] }>(
            `models:${brand.codigo}`,
            () => fipeFetch(`/marcas/${brand.codigo}/modelos`),
          );

          // O catálogo interno inclui o nome da marca no modelo — remova antes de casar.
          const modelName = stripBrandFromModel(modelNameRaw, brand.nome);
          // Tenta variações comuns (5 EV ↔ E5) e a query completa com versão.
          const candidates = [
            ...modelSynonyms(modelName).map((m) => [m, version].filter(Boolean).join(" ")),
            ...modelSynonyms(modelName),
          ];
          // Prefere modelos que casem com o combustível ("hibr" p/ HEV/PHEV, "eletr" p/ EV)
          // para não capturar a variante a combustão de mesmo nome (ex.: Fastback Flex vs Hybrid).
          const prefer =
            type === "hibrido" || type === "phev" ? ["hibr", "hybrid"]
            : type === "eletrico" ? ["eletr", "eletric", "ev "]
            : [];
          let model: FipeModel | null = null;
          for (const q of candidates) {
            model = bestMatch(models.modelos, q, prefer);
            if (model) break;
          }
          if (!model) throw new Error("model");

          const years = await fcache<FipeYear[]>(
            `years:${brand.codigo}:${model.codigo}`,
            () => fipeFetch<FipeYear[]>(`/marcas/${brand.codigo}/modelos/${model.codigo}/anos`),
          );
          if (!years.length) throw new Error("years");

          // Filter by fuel suffix matching the powertrain type.
          const suffixes = fuelSuffixesFor(type);
          const withSuffix = years
            .map(y => {
              const parts = String(y.codigo).split("-");
              return { y, n: Number(parts[0]) || 0, suf: Number(parts[1]) || 0 };
            })
            .filter(x => x.n >= 1990 && x.n <= 2100);

          let filtered = withSuffix.filter(x => suffixes.includes(x.suf));
          // Para elétrico/híbrido NÃO caímos em gasolina; se não houver match,
          // retornamos vazio para o front mostrar "Não foi possível verificar".
          const isElectricOrHybrid = type === "eletrico" || type === "phev" || type === "hibrido";
          if (!filtered.length && !isElectricOrHybrid) filtered = withSuffix;

          filtered.sort((a, b) => Math.abs(a.n - year) - Math.abs(b.n - year) || b.n - a.n);
          const pick = filtered.slice(0, 2);
          if (!pick.length) throw new Error("no year pick");

          const values = await Promise.all(
            pick.map(async ({ y, n }) => {
              try {
                const v = await fcache<FipeValue>(
                  `val:${brand.codigo}:${model.codigo}:${y.codigo}`,
                  () => fipeFetch<FipeValue>(`/marcas/${brand.codigo}/modelos/${model.codigo}/anos/${y.codigo}`),
                );
                const p = priceFromValor(v.Valor);
                return {
                  year: n,
                  label: p.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                  price: p,
                  fipeCode: v.CodigoFipe,
                };
              } catch {
                return null;
              }
            }),
          );

          const prices = values.filter(Boolean) as Array<{ year: number; label: string; price: number; fipeCode: string }>;
          if (!prices.length) throw new Error("no values");

          return Response.json({
            brandName: brand.nome,
            modelName: model.nome,
            brandCode: brand.codigo,
            modelCode: String(model.codigo),
            yearCode: pick[0].y.codigo,
            source: "fipe",
            reference: "FIPE",
            prices,
          });
        } catch (err) {
          // Strict mode: NO fallback estimate. Return empty so the UI hides instead of misleading.
          return Response.json({ source: "none", error: (err as Error).message, prices: [] });
        }
      },
    },
  },
});
