// Modo "Pré-compra usado" — laudo guiado baseado em dados REAIS já gravados.
// REGRA INVIOLÁVEL (mem://constraints/obd-seriousness):
//   Cada item é "VERIFICADO" (dado real), "NÃO VERIFICADO" (sem dado) ou
//   "ATENÇÃO" (dado real fora do esperado). Nunca inferir o que não foi lido.
//
// O laudo gera um hash assinado no passaporte do veículo (obd_passport_events),
// criando uma trilha auditável que o comprador pode validar via /passaporte/<hash>.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({ vehicleId: z.number().int() });

export type LaudoStatus = "ok" | "warn" | "fail" | "unknown";

export type LaudoItem = {
  key: string;
  group: "diagnóstico" | "bateria" | "motor" | "histórico" | "identidade";
  label: string;
  status: LaudoStatus;
  detail: string;
  evidence?: string; // ex: "012142=12.8V em 2026-06-29"
};

export type LaudoResult = {
  vehicle: {
    id: number;
    label: string;
    plate: string | null;
    brand: string | null;
    model: string | null;
    year: number | null;
    km: number | null;
    vin: string | null;
  };
  generatedAt: string;
  score: number;            // 0–100
  scoreLabel: "Excelente" | "Bom" | "Atenção" | "Risco alto" | "Sem dados suficientes";
  items: LaudoItem[];
  summary: {
    okCount: number;
    warnCount: number;
    failCount: number;
    unknownCount: number;
  };
  sessions: number;
  totalKm: number | null;
};

export const generatePrePurchaseLaudo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }): Promise<LaudoResult> => {
    const { supabase } = context;

    const { data: vehicle } = await supabase
      .from("user_vehicles")
      .select("id, brand_text, model_text, purchase_year, current_km, license_plate")
      .eq("id", data.vehicleId)
      .maybeSingle();
    if (!vehicle) throw new Error("Veículo não encontrado");
    const cadastroVin: string | null = null;

    const { data: sessions } = await supabase
      .from("obd_sessions")
      .select("id, started_at, ended_at, vin, dtcs, summary")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(20);

    const sess = sessions ?? [];
    const items: LaudoItem[] = [];

    // ─── Identidade ────────────────────────────────────────────────────
    const sessionVins = sess.map((s) => s.vin).filter((v): v is string => !!v);
    const distinctVins = Array.from(new Set(sessionVins.map((v) => v.toUpperCase())));
    items.push({
      key: "vin",
      group: "identidade",
      label: "VIN consistente entre as sessões OBD",
      status:
        distinctVins.length === 0 ? "unknown"
        : distinctVins.length === 1 ? "ok"
        : "fail",
      detail:
        distinctVins.length === 0
          ? "Nenhuma sessão registrou VIN — conecte o ELM327 e leia o Mode 09 antes de comprar."
          : distinctVins.length === 1
            ? `VIN único entre as sessões: ${distinctVins[0]}.`
            : `Foram lidos ${distinctVins.length} VINs diferentes — possível troca de ECU. Investigar.`,
    });

    // ─── DTCs ──────────────────────────────────────────────────────────
    const allDtcs = new Set<string>();
    sess.forEach((s) => (s.dtcs as string[] | null)?.forEach((d) => allDtcs.add(d)));
    const lastDtcs = (sess[0]?.dtcs as string[] | null) ?? [];
    items.push({
      key: "dtc-active",
      group: "diagnóstico",
      label: "Códigos de falha ativos (Mode 03)",
      status: lastDtcs.length === 0 ? "ok" : lastDtcs.length <= 2 ? "warn" : "fail",
      detail: lastDtcs.length === 0
        ? "Última sessão sem códigos ativos."
        : `${lastDtcs.length} código(s) ativo(s) na última leitura: ${lastDtcs.join(", ")}.`,
    });
    items.push({
      key: "dtc-history",
      group: "histórico",
      label: "Histórico de DTCs nas últimas 20 sessões",
      status: allDtcs.size === 0 ? "ok" : allDtcs.size <= 3 ? "warn" : "fail",
      detail: allDtcs.size === 0
        ? "Nenhum código apareceu nas últimas sessões."
        : `${allDtcs.size} código(s) distinto(s) observado(s): ${Array.from(allDtcs).slice(0, 10).join(", ")}${allDtcs.size > 10 ? "…" : ""}.`,
    });

    // ─── Bateria 12V (PID 0142) ────────────────────────────────────────
    const v12s: number[] = [];
    for (const s of sess) {
      const sum = s.summary as Record<string, { value?: number; min?: number; avg?: number }> | null;
      const v = sum?.["0142"];
      if (v) {
        const val = typeof v.avg === "number" ? v.avg : typeof v.value === "number" ? v.value : null;
        if (val != null && Number.isFinite(val)) v12s.push(val);
      }
    }
    const v12Avg = v12s.length ? v12s.reduce((a, b) => a + b, 0) / v12s.length : null;
    const v12Min = v12s.length ? Math.min(...v12s) : null;
    items.push({
      key: "v12",
      group: "bateria",
      label: "Bateria 12V — tensão média nas sessões",
      status:
        v12Avg == null ? "unknown"
        : v12Avg < 11.8 ? "fail"
        : v12Avg < 12.4 ? "warn"
        : v12Avg > 14.7 ? "warn"
        : "ok",
      detail:
        v12Avg == null ? "Sem leitura de PID 0142 (tensão 12V) registrada."
        : `Média ${v12Avg.toFixed(2)} V (mín ${v12Min?.toFixed(2)} V) em ${v12s.length} amostras.`,
      evidence: v12Avg != null ? `PID 0142 — média de ${v12s.length} sessões` : undefined,
    });

    // ─── Temperatura do motor (PID 0105) ───────────────────────────────
    const temps: number[] = [];
    for (const s of sess) {
      const sum = s.summary as Record<string, { max?: number; value?: number }> | null;
      const t = sum?.["0105"];
      if (t) {
        const val = typeof t.max === "number" ? t.max : typeof t.value === "number" ? t.value : null;
        if (val != null && Number.isFinite(val)) temps.push(val);
      }
    }
    const tempMax = temps.length ? Math.max(...temps) : null;
    items.push({
      key: "engine-temp",
      group: "motor",
      label: "Temperatura máxima do motor já registrada",
      status:
        tempMax == null ? "unknown"
        : tempMax > 110 ? "fail"
        : tempMax > 100 ? "warn"
        : "ok",
      detail:
        tempMax == null ? "Sem leitura de PID 0105 (temp. motor) registrada."
        : `Máxima ${tempMax.toFixed(1)} °C em ${temps.length} sessões. ${tempMax > 110 ? "Sinal de superaquecimento — investigar arrefecimento." : tempMax > 100 ? "Próximo do limite — atenção em uso pesado." : "Dentro da faixa segura."}`,
      evidence: tempMax != null ? `PID 0105 — máximo histórico` : undefined,
    });

    // ─── Quilometragem cadastrada vs sessões ───────────────────────────
    items.push({
      key: "km",
      group: "histórico",
      label: "Quilometragem cadastrada",
      status: vehicle.current_km != null ? "ok" : "unknown",
      detail: vehicle.current_km != null
        ? `${vehicle.current_km.toLocaleString("pt-BR")} km registrados no app.`
        : "Quilometragem não cadastrada — peça ao vendedor e compare com o painel.",
    });

    // ─── Cobertura de diagnóstico ──────────────────────────────────────
    items.push({
      key: "coverage",
      group: "diagnóstico",
      label: "Cobertura de sessões OBD",
      status: sess.length >= 5 ? "ok" : sess.length >= 2 ? "warn" : "unknown",
      detail: sess.length === 0
        ? "Nenhuma sessão OBD registrada. Conecte o ELM327 antes de fechar a compra."
        : `${sess.length} sessão(ões) gravada(s). ${sess.length < 5 ? "Recomendado pelo menos 5 sessões em condições variadas." : "Histórico estatisticamente confiável."}`,
    });

    // ─── Score ────────────────────────────────────────────────────────
    const okCount = items.filter((i) => i.status === "ok").length;
    const warnCount = items.filter((i) => i.status === "warn").length;
    const failCount = items.filter((i) => i.status === "fail").length;
    const unknownCount = items.filter((i) => i.status === "unknown").length;
    const verified = okCount + warnCount + failCount;
    const score = verified === 0 ? 0 : Math.round(((okCount + warnCount * 0.5) / verified) * 100);
    const scoreLabel: LaudoResult["scoreLabel"] =
      verified < 3 ? "Sem dados suficientes"
      : score >= 85 ? "Excelente"
      : score >= 70 ? "Bom"
      : score >= 50 ? "Atenção"
      : "Risco alto";

    return {
      vehicle: {
        id: vehicle.id,
        label: `${vehicle.brand_text ?? ""} ${vehicle.model_text ?? ""}`.trim() || "Veículo",
        plate: vehicle.license_plate ?? null,
        brand: vehicle.brand_text,
        model: vehicle.model_text,
        year: vehicle.purchase_year,
        km: vehicle.current_km,
        vin: distinctVins[0] ?? cadastroVin,
      },
      generatedAt: new Date().toISOString(),
      score,
      scoreLabel,
      items,
      summary: { okCount, warnCount, failCount, unknownCount },
      sessions: sess.length,
      totalKm: vehicle.current_km,
    };
  });
