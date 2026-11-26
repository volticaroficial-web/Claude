import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { generateText } from "ai";
import { z } from "zod";

export type DtcLaudo = {
  code: string;
  title: string;
  severity: "baixa" | "media" | "alta" | "critica";
  description: string;
  symptoms?: string[];
  probableCauses?: string[];
  /** Passos de verificação/reparo, na ordem recomendada. */
  repairSteps?: string[];
  recommendedParts?: string[];
  estimatedCostBRL?: { min: number; max: number };
  urgency?: string;
  diyFriendly?: boolean;
};

export type HealthScore = {
  score: number;
  issues: string[];
  summary: string;
  currentKm: number | null;
  sessionsAnalyzed: number;
};

export type WeeklyReport = {
  id: number;
  title: string | null;
  content_md: string;
  generated_at: string;
} | null;

const ComputeInput = z.object({ vehicleId: z.number() });

export const computeHealthScore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ComputeInput.parse(d))
  .handler(async ({ data, context }): Promise<HealthScore> => {
    const { supabase } = context;
    const { data: vehicle } = await supabase
      .from("user_vehicles")
      .select("id, current_km")
      .eq("id", data.vehicleId)
      .maybeSingle();
    if (!vehicle) throw new Error("Veículo não encontrado");

    const { data: sessions } = await supabase
      .from("obd_sessions")
      .select("id, dtcs, summary, started_at")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(10);

    const { data: services } = await supabase
      .from("service_records")
      .select("title, serviced_at, km_at_service")
      .eq("user_vehicle_id", data.vehicleId)
      .order("serviced_at", { ascending: false })
      .limit(30);

    let score = 100;
    const issues: string[] = [];
    const lastDtcs = (sessions?.[0]?.dtcs as string[] | null) ?? [];
    if (lastDtcs.length > 0) {
      score -= Math.min(40, lastDtcs.length * 12);
      issues.push(`${lastDtcs.length} código(s) ativo(s): ${lastDtcs.slice(0, 3).join(", ")}`);
    }

    const oil = (services ?? []).find((s) => /óleo|oleo|oil/i.test(s.title ?? ""));
    if (oil?.serviced_at) {
      const daysAgo = Math.floor((Date.now() - new Date(oil.serviced_at).getTime()) / 86400000);
      if (daysAgo > 365) { score -= 20; issues.push("Óleo há mais de 1 ano"); }
      else if (daysAgo > 270) { score -= 10; issues.push("Óleo próximo do limite"); }
    } else {
      score -= 10;
      issues.push("Sem registro de troca de óleo");
    }

    const summaryVals = (key: string) =>
      (sessions ?? [])
        .map((s) => {
          const summary = s.summary as Record<string, { value?: number }> | null;
          return summary?.[key]?.value;
        })
        .filter((v): v is number => typeof v === "number");

    const batteries = summaryVals("0142");
    const avgBat = batteries.length ? batteries.reduce((a, b) => a + b, 0) / batteries.length : null;
    if (avgBat !== null) {
      if (avgBat < 12.0) { score -= 15; issues.push(`Bateria fraca (${avgBat.toFixed(1)}V)`); }
      else if (avgBat < 12.4) { score -= 7; issues.push(`Bateria baixa (${avgBat.toFixed(1)}V)`); }
    }

    const temps = summaryVals("0105");
    const maxTemp = temps.length ? Math.max(...temps) : null;
    if (maxTemp !== null && maxTemp > 105) { score -= 15; issues.push(`Temperatura alta (${maxTemp}°C)`); }
    else if (maxTemp !== null && maxTemp > 98) { score -= 5; }

    score = Math.max(0, Math.min(100, Math.round(score)));

    return {
      score,
      issues,
      summary: score >= 90 ? "Tudo certo com seu veículo."
        : score >= 70 ? "Atenção em alguns pontos."
        : score >= 50 ? "Manutenção recomendada em breve."
        : "Diagnóstico urgente recomendado.",
      currentKm: vehicle.current_km ?? null,
      sessionsAnalyzed: sessions?.length ?? 0,
    };
  });

const LaudoInput = z.object({
  vehicleId: z.number(),
  dtc: z.string().min(3),
  /** Veículo real lido pelo chassi (VIN) — tem prioridade sobre a garagem. */
  vinBrand: z.string().optional(),
  vinModel: z.string().optional(),
  vinYear: z.number().nullable().optional(),
});

export const generateDtcLaudo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => LaudoInput.parse(d))
  .handler(async ({ data, context }): Promise<DtcLaudo> => {
    const { supabase, userId } = context;

    const { data: cached } = await supabase
      .from("obd_dtc_laudos")
      .select("laudo_json")
      .eq("user_vehicle_id", data.vehicleId)
      .eq("dtc", data.dtc)
      .maybeSingle();
    const cachedLaudo = cached ? (cached.laudo_json as DtcLaudo) : null;
    // Laudos antigos (sem passos de reparo) são regerados no formato novo.
    if (cachedLaudo?.repairSteps?.length) return cachedLaudo;

    const { data: vehicle } = await supabase
      .from("user_vehicles")
      .select("current_km, brand_text, model_text, purchase_year")
      .eq("id", data.vehicleId)
      .maybeSingle();

    const brand = data.vinBrand?.trim() || vehicle?.brand_text || "";
    const model = data.vinModel?.trim() || vehicle?.model_text || "";
    const year = data.vinYear ?? vehicle?.purchase_year ?? "";

    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const gateway = createLovableAiGatewayProvider(key);

    const prompt = `Você é um mecânico especialista. Gere um LAUDO TÉCNICO em JSON para o código DTC "${data.dtc}".
Veículo: ${brand} ${model} ${year}.
KM atual: ${vehicle?.current_km ?? "desconhecido"}.

Regras: use apenas informação técnica consolidada para este código segundo a norma SAE J1979 e a prática de oficina. Não invente peça ou procedimento específico do modelo se não tiver certeza — nesse caso seja genérico e diga que a verificação depende do manual do fabricante.

Responda APENAS com JSON válido nesse formato (sem texto fora do JSON, sem markdown):
{
  "code": "${data.dtc}",
  "title": "nome curto da falha",
  "severity": "baixa" | "media" | "alta" | "critica",
  "description": "explicação em 2-3 frases para leigos",
  "symptoms": ["sintoma 1", "sintoma 2"],
  "probableCauses": ["causa mais provável primeiro", "causa 2"],
  "repairSteps": ["passo 1 de verificação", "passo 2", "passo 3"],
  "recommendedParts": ["peça 1"],
  "estimatedCostBRL": { "min": 0, "max": 0 },
  "urgency": "pode rodar" | "agendar logo" | "não rode",
  "diyFriendly": true
}`;


    let text = "";
    try {
      const res = await generateText({
        model: gateway("google/gemini-2.5-flash"),
        prompt,
      });
      text = res.text;
    } catch (err) {
      throw new Error("IA indisponível: " + (err instanceof Error ? err.message : "erro"));
    }

    let laudo: DtcLaudo;
    try {
      const cleaned = text.replace(/```json\n?|```/g, "").trim();
      laudo = JSON.parse(cleaned) as DtcLaudo;
    } catch {
      laudo = {
        code: data.dtc,
        title: "Laudo indisponível",
        severity: "media",
        description: text.slice(0, 400) || "A IA não conseguiu gerar o laudo agora. Tente novamente.",
      };
    }

    // Cache best-effort — não bloqueia retorno se falhar (ex.: RLS/coluna).
    try {
      if (cachedLaudo) {
        await supabase
          .from("obd_dtc_laudos")
          .delete()
          .eq("user_vehicle_id", data.vehicleId)
          .eq("dtc", data.dtc);
      }
      await supabase.from("obd_dtc_laudos").insert({
        user_vehicle_id: data.vehicleId,
        dtc: data.dtc,
        laudo_json: laudo as never,
        user_id: userId,
      });
    } catch {
      /* ignore — laudo ainda retorna ao cliente */
    }

    return laudo;
  });

const ReportInput = z.object({ vehicleId: z.number() });

export const generateWeeklyReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ReportInput.parse(d))
  .handler(async ({ data, context }): Promise<WeeklyReport> => {
    const { supabase, userId } = context;
    const since = new Date(Date.now() - 30 * 86400000).toISOString();

    const { data: vehicle } = await supabase
      .from("user_vehicles")
      .select("current_km, brand_text, model_text, purchase_year")
      .eq("id", data.vehicleId)
      .maybeSingle();
    const { data: sessions } = await supabase
      .from("obd_sessions")
      .select("started_at, dtcs, summary")
      .eq("user_vehicle_id", data.vehicleId)
      .gte("started_at", since)
      .order("started_at", { ascending: false });
    const { data: trips } = await supabase
      .from("obd_trips")
      .select("started_at, distance_km, avg_consumption, max_speed, idle_time_s")
      .eq("user_vehicle_id", data.vehicleId)
      .gte("started_at", since);

    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const gateway = createLovableAiGatewayProvider(key);

    const prompt = `Você é um analista automotivo. Gere um RELATÓRIO MENSAL em markdown (português BR) para o veículo:
${vehicle?.brand_text ?? ""} ${vehicle?.model_text ?? ""} ${vehicle?.purchase_year ?? ""} — ${vehicle?.current_km ?? "?"} km.

Sessões OBD (últimos 30 dias):
${JSON.stringify(sessions ?? [], null, 2).slice(0, 6000)}

Viagens (últimos 30 dias):
${JSON.stringify(trips ?? [], null, 2).slice(0, 3000)}

Estrutura:
## Resumo executivo
## Comportamento de condução
## Saúde mecânica
## Suspeitas e alertas
## Recomendações prioritárias
## Previsão para os próximos 30 dias

Use bullets, números reais dos dados, e seja específico.`;

    const { text } = await generateText({
      model: gateway("google/gemini-2.5-pro"),
      prompt,
    });

    const { data: saved } = await supabase
      .from("obd_ai_reports")
      .insert({
        user_vehicle_id: data.vehicleId,
        user_id: userId,
        report_type: "monthly",
        title: `Relatório mensal — ${new Date().toLocaleDateString("pt-BR")}`,
        content_md: text,
      })
      .select("id, title, content_md, generated_at")
      .single();

    return saved as WeeklyReport;
  });

// ============================================================
// Diagnóstico inteligente automático
// ============================================================

export type DiagnosticReport = {
  id: number;
  generated_at: string;
  resumo: string;
  risco_geral: "baixo" | "medio" | "alto" | "critico";
  pontos_atencao: Array<{ titulo: string; severidade: "baixa" | "media" | "alta"; detalhe: string }>;
  recomendacoes: Array<{ acao: string; prazo: string; categoria: string }>;
  dtcs_explicados: Array<{ code: string; explicacao: string }>;
};

const DiagInput = z.object({
  vehicleId: z.number(),
  force: z.boolean().optional(),
  /** Veículo real lido pelo chassi (VIN) — prioridade sobre a garagem. */
  vinBrand: z.string().optional(),
  vinModel: z.string().optional(),
  vinYear: z.number().nullable().optional(),
  vin: z.string().optional(),
  /** Códigos lidos agora pelo scanner (leitura ao vivo). */
  liveDtcs: z.object({
    confirmed: z.array(z.string()).optional(),
    pending: z.array(z.string()).optional(),
    permanent: z.array(z.string()).optional(),
  }).optional(),
});


export const generateDiagnosticReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => DiagInput.parse(d))
  .handler(async ({ data, context }): Promise<DiagnosticReport> => {
    const { supabase, userId } = context;

    // Cache: reuse most-recent report < 6h, unless force
    if (!data.force) {
      const sixHoursAgo = new Date(Date.now() - 6 * 3600_000).toISOString();
      const { data: cached } = await supabase
        .from("obd_ai_reports")
        .select("id, generated_at, content_md, context_json")
        .eq("user_vehicle_id", data.vehicleId)
        .eq("report_type", "diagnostic")
        .gte("generated_at", sixHoursAgo)
        .order("generated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (cached?.context_json) {
        return {
          id: cached.id,
          generated_at: cached.generated_at,
          ...(cached.context_json as Omit<DiagnosticReport, "id" | "generated_at">),
        };
      }
    }

    const { data: vehicle } = await supabase
      .from("user_vehicles")
      .select("current_km, brand_text, model_text, purchase_year")
      .eq("id", data.vehicleId)
      .maybeSingle();
    const { data: sessions } = await supabase
      .from("obd_sessions")
      .select("started_at, dtcs, summary")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(5);
    const { data: trips } = await supabase
      .from("obd_trips")
      .select("started_at, distance_km, avg_consumption, max_speed, idle_time_s")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(20);
    const { data: alerts } = await supabase
      .from("obd_alert_events")
      .select("metric, value, threshold, created_at")
      .eq("vehicle_id", data.vehicleId)
      .order("created_at", { ascending: false })
      .limit(15);
    const { data: services } = await supabase
      .from("service_records")
      .select("title, serviced_at, km_at_service")
      .eq("user_vehicle_id", data.vehicleId)
      .order("serviced_at", { ascending: false })
      .limit(5);

    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const gateway = createLovableAiGatewayProvider(key);

    // Contexto derivado: lista real de PIDs suportados + estatísticas por PID
    // calculadas a partir do summary das últimas sessões (sem invenção).
    const pidStats = new Map<string, { unit: string; values: number[] }>();
    for (const s of sessions ?? []) {
      const summary = (s.summary ?? {}) as Record<string, { value?: number; unit?: string }>;
      for (const [pid, r] of Object.entries(summary)) {
        if (typeof r?.value !== "number" || !Number.isFinite(r.value)) continue;
        const entry = pidStats.get(pid) ?? { unit: r.unit ?? "", values: [] };
        entry.values.push(r.value);
        if (!entry.unit && r.unit) entry.unit = r.unit;
        pidStats.set(pid, entry);
      }
    }
    const supportedPidsLine = [...pidStats.keys()].sort().join(", ");
    const pidStatsLines = [...pidStats.entries()].sort().map(([pid, e]) => {
      const min = Math.min(...e.values);
      const max = Math.max(...e.values);
      const mean = e.values.reduce((a, b) => a + b, 0) / e.values.length;
      return `- ${pid} (n=${e.values.length}): min ${min}${e.unit} · média ${mean.toFixed(1)}${e.unit} · máx ${max}${e.unit}`;
    }).join("\n");

    const tripsForStats = (trips ?? []) as Array<{ distance_km: number|null; avg_consumption: number|null; max_speed: number|null; idle_time_s: number|null }>;
    const dists = tripsForStats.map(t => Number(t.distance_km)).filter(n => Number.isFinite(n) && n > 0);
    const cons = tripsForStats.map(t => Number(t.avg_consumption)).filter(n => Number.isFinite(n) && n > 0);
    const maxSp = tripsForStats.map(t => Number(t.max_speed)).filter(n => Number.isFinite(n) && n > 0);
    const tripsSummary = tripsForStats.length ? [
      `- Viagens: ${tripsForStats.length}`,
      dists.length ? `- Distância total: ${dists.reduce((a,b)=>a+b,0).toFixed(1)} km` : "",
      cons.length ? `- Consumo médio real: ${(cons.reduce((a,b)=>a+b,0)/cons.length).toFixed(2)}` : "",
      maxSp.length ? `- Vel. máx observada: ${Math.round(Math.max(...maxSp))} km/h` : "",
    ].filter(Boolean).join("\n") : "- Sem viagens registradas.";

    const vinLabel = [data.vinBrand, data.vinModel, data.vinYear].filter(Boolean).join(" ").trim();
    const garageLabel = [vehicle?.brand_text, vehicle?.model_text, vehicle?.purchase_year].filter(Boolean).join(" ").trim();
    const liveDtcBlock = [
      data.liveDtcs?.confirmed?.length ? `- Confirmados (Modo 03): ${data.liveDtcs.confirmed.join(", ")}` : "",
      data.liveDtcs?.pending?.length ? `- Pendentes (Modo 07): ${data.liveDtcs.pending.join(", ")}` : "",
      data.liveDtcs?.permanent?.length ? `- Permanentes (Modo 0A): ${data.liveDtcs.permanent.join(", ")}` : "",
    ].filter(Boolean).join("\n");

    const prompt = `Você é um diagnóstico automotivo sênior. Analise APENAS os dados reais abaixo e gere um RELATÓRIO em JSON válido (sem markdown). Nunca invente PIDs, DTCs ou valores não presentes.

Veículo REAL identificado pelo chassi (VIN${data.vin ? ` ${data.vin}` : ""}): ${vinLabel || "não identificado"}.
Veículo cadastrado na garagem (use só se o VIN não identificar): ${garageLabel || "não informado"}.
KM atual: ${vehicle?.current_km ?? "?"} km.
${vinLabel ? "Trate o veículo do VIN como o verdadeiro; ignore divergências da garagem." : ""}

Códigos lidos AGORA pelo scanner:
${liveDtcBlock || "- nenhuma leitura ao vivo enviada"}

PIDs suportados por esta ECU (obtidos por 0100/0120/0140):
${supportedPidsLine || "aguardando descoberta"}


Estatísticas reais por PID (últimas sessões):
${pidStatsLines || "sem leituras suficientes"}

Resumo de viagens (PID 010D/015E/015B):
${tripsSummary}

Sessões OBD recentes:
${JSON.stringify(sessions ?? [], null, 1).slice(0, 4000)}

Viagens recentes:
${JSON.stringify(trips ?? [], null, 1).slice(0, 2500)}

Alertas disparados:
${JSON.stringify(alerts ?? [], null, 1).slice(0, 1500)}

Últimos serviços:
${JSON.stringify(services ?? [], null, 1).slice(0, 1000)}

Responda APENAS com JSON neste formato (português BR, frases curtas e objetivas):
{
  "resumo": "1-2 frases sobre o estado geral",
  "risco_geral": "baixo" | "medio" | "alto" | "critico",
  "pontos_atencao": [{ "titulo": "...", "severidade": "baixa|media|alta", "detalhe": "..." }],
  "recomendacoes": [{ "acao": "...", "prazo": "ex: 500 km, 30 dias", "categoria": "manutenção|inspeção|peça|condução" }],
  "dtcs_explicados": [{ "code": "P0420", "explicacao": "em linguagem simples" }]
}`;

    let text = "";
    try {
      const res = await generateText({
        model: gateway("google/gemini-2.5-flash"),
        prompt,
      });
      text = res.text;
    } catch (err) {
      throw new Error("IA indisponível: " + (err instanceof Error ? err.message : "erro"));
    }

    let payload: Omit<DiagnosticReport, "id" | "generated_at">;
    try {
      const cleaned = text.replace(/```json\n?|```/g, "").trim();
      payload = JSON.parse(cleaned);
    } catch {
      payload = {
        resumo: text.slice(0, 300),
        risco_geral: "medio",
        pontos_atencao: [],
        recomendacoes: [],
        dtcs_explicados: [],
      };
    }

    const { data: saved } = await supabase
      .from("obd_ai_reports")
      .insert({
        user_vehicle_id: data.vehicleId,
        user_id: userId,
        report_type: "diagnostic",
        title: `Diagnóstico IA — ${new Date().toLocaleDateString("pt-BR")}`,
        content_md: payload.resumo,
        context_json: payload as never,
      })
      .select("id, generated_at")
      .single();

    return {
      id: saved?.id ?? 0,
      generated_at: saved?.generated_at ?? new Date().toISOString(),
      ...payload,
    };
  });
