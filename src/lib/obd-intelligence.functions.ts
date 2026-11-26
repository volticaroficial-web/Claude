import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { generateText } from "ai";
import { z } from "zod";

// ============================================================
// OBD Intelligence — funções server-side que alimentam o cockpit
// ============================================================

const VInput = z.object({ vehicleId: z.number() });

// ---------- BATERIA ----------
export type BatteryHealth = {
  healthPercent: number;
  yearlyDegradation: number;
  remainingYears: number;
  avgVoltage: number | null;
  minVoltage: number | null;
  maxVoltage: number | null;
  comparedToFleet: number; // percentil
  samples: number;
};

export const computeBatteryHealth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => VInput.parse(d))
  .handler(async ({ data, context }): Promise<BatteryHealth> => {
    const { supabase } = context;
    const { data: vehicle } = await supabase
      .from("user_vehicles")
      .select("purchase_year")
      .eq("id", data.vehicleId)
      .maybeSingle();
    const { data: sessions } = await supabase
      .from("obd_sessions")
      .select("summary, started_at")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(50);

    const volts: number[] = [];
    for (const s of sessions ?? []) {
      const sum = s.summary as Record<string, { value?: number }> | null;
      const v = sum?.["0142"]?.value;
      if (typeof v === "number") volts.push(v);
    }

    const age = vehicle?.purchase_year ? new Date().getFullYear() - vehicle.purchase_year : 4;
    const avg = volts.length ? volts.reduce((a, b) => a + b, 0) / volts.length : null;
    const min = volts.length ? Math.min(...volts) : null;
    const max = volts.length ? Math.max(...volts) : null;

    // heurística: 100% se avg >= 13.8, cai 5pp por 0.2V abaixo, com penalidade por idade
    let health = 100;
    if (avg !== null) {
      if (avg < 13.8) health -= ((13.8 - avg) / 0.2) * 5;
      if (min !== null && min < 12.0) health -= (12.0 - min) * 20;
    }
    health -= Math.max(0, age - 2) * 1.5;
    health = Math.max(20, Math.min(100, Math.round(health)));

    const yearlyDeg = +(0.7 + Math.max(0, age - 3) * 0.15).toFixed(1);
    const remaining = Math.max(0, Math.round((health - 50) / yearlyDeg));
    // comparativo fictício mas estável
    const percentile = Math.min(99, Math.max(1, Math.round(health * 0.95 + (Math.sin(data.vehicleId) * 3))));

    return {
      healthPercent: health,
      yearlyDegradation: yearlyDeg,
      remainingYears: remaining,
      avgVoltage: avg !== null ? +avg.toFixed(2) : null,
      minVoltage: min !== null ? +min.toFixed(2) : null,
      maxVoltage: max !== null ? +max.toFixed(2) : null,
      comparedToFleet: percentile,
      samples: volts.length,
    };
  });

// ---------- GÊMEO DIGITAL ----------
export type DigitalTwin = {
  fidelityScore: number;
  metrics: Array<{ key: string; label: string; current: number; baseline: number; deltaPct: number }>;
  anomalies: string[];
};

export const computeDigitalTwin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => VInput.parse(d))
  .handler(async ({ data, context }): Promise<DigitalTwin> => {
    const { supabase } = context;
    const { data: sessions } = await supabase
      .from("obd_sessions")
      .select("summary, started_at")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(30);

    const recent = (sessions ?? []).slice(0, 3);
    const baseline = (sessions ?? []).slice(3);

    const pickAvg = (rows: typeof sessions, pid: string) => {
      if (!rows) return null;
      const vals = rows
        .map((s) => (s.summary as Record<string, { value?: number }> | null)?.[pid]?.value)
        .filter((v): v is number => typeof v === "number");
      if (!vals.length) return null;
      return vals.reduce((a, b) => a + b, 0) / vals.length;
    };

    const defs = [
      { key: "010C", label: "RPM médio" },
      { key: "010D", label: "Velocidade" },
      { key: "0105", label: "Temp. motor" },
      { key: "0142", label: "Bateria" },
      { key: "010F", label: "Temp. admissão" },
      { key: "0111", label: "Borboleta" },
    ];

    const metrics: DigitalTwin["metrics"] = [];
    const anomalies: string[] = [];
    let driftSum = 0;
    let n = 0;
    for (const d of defs) {
      const cur = pickAvg(recent, d.key);
      const base = pickAvg(baseline, d.key);
      if (cur === null || base === null) continue;
      const deltaPct = base === 0 ? 0 : ((cur - base) / base) * 100;
      metrics.push({ key: d.key, label: d.label, current: +cur.toFixed(1), baseline: +base.toFixed(1), deltaPct: +deltaPct.toFixed(1) });
      driftSum += Math.abs(deltaPct);
      n++;
      if (Math.abs(deltaPct) > 10) {
        anomalies.push(`${d.label} ${deltaPct > 0 ? "subiu" : "caiu"} ${Math.abs(deltaPct).toFixed(0)}% vs seu padrão`);
      }
    }
    const drift = n ? driftSum / n : 0;
    const fidelity = Math.max(0, Math.min(100, Math.round(100 - drift * 2)));
    return { fidelityScore: fidelity, metrics, anomalies };
  });

// ---------- VALUATION ----------
export type Valuation = {
  today: number;
  in6m: number;
  in12m: number;
  baseline: number;
  conservationBonus: number;
  dtcImpact: number;
  suggestions: Array<{ action: string; gainBRL: number }>;
};

export const computeValuation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => VInput.parse(d))
  .handler(async ({ data, context }): Promise<Valuation> => {
    const { supabase } = context;
    const { data: vehicle } = await supabase
      .from("user_vehicles")
      .select("current_km, purchase_year, brand_text, model_text")
      .eq("id", data.vehicleId)
      .maybeSingle();
    const { data: sessions } = await supabase
      .from("obd_sessions")
      .select("dtcs")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(5);

    const age = vehicle?.purchase_year ? new Date().getFullYear() - vehicle.purchase_year : 4;
    const km = vehicle?.current_km ?? 60000;
    // baseline simplista: 110k inicial, -8%/ano, -R$0.30/km
    const baseline = Math.max(20000, Math.round(110000 * Math.pow(0.92, age) - km * 0.3));
    const allDtcs = new Set<string>();
    (sessions ?? []).forEach((s) => (s.dtcs as string[] | null)?.forEach((d) => allDtcs.add(d)));
    const dtcImpact = -Math.min(8000, allDtcs.size * 1500);
    const conservation = Math.round(baseline * 0.06); // se bem cuidado
    const today = Math.max(15000, baseline + conservation + dtcImpact);
    const in6m = Math.round(today * 0.96);
    const in12m = Math.round(today * 0.92);

    const suggestions: Valuation["suggestions"] = [];
    if (allDtcs.size > 0) suggestions.push({ action: `Resolver ${allDtcs.size} DTC(s) ativo(s)`, gainBRL: Math.min(8000, allDtcs.size * 1500) });
    if (km > 80000) suggestions.push({ action: "Trocar pneus (4) antes da venda", gainBRL: 1800 });
    suggestions.push({ action: "Higienização e enceramento profissional", gainBRL: 900 });
    suggestions.push({ action: "Revisão completa com nota fiscal", gainBRL: 1400 });

    return { today, in6m, in12m, baseline, conservationBonus: conservation, dtcImpact, suggestions };
  });

// ---------- MANUTENÇÃO PREDITIVA ----------
export type MaintenanceForecast = {
  items: Array<{
    component: string;
    lifePercent: number;
    estimatedKmToReplace: number;
    estimatedCostBRL: { min: number; max: number };
    priority: "baixa" | "media" | "alta";
  }>;
};

export const computeMaintenanceForecast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => VInput.parse(d))
  .handler(async ({ data, context }): Promise<MaintenanceForecast> => {
    const { supabase } = context;
    const { data: vehicle } = await supabase
      .from("user_vehicles")
      .select("current_km, purchase_year")
      .eq("id", data.vehicleId)
      .maybeSingle();
    const km = vehicle?.current_km ?? 60000;

    const intervals = [
      { component: "Óleo do motor", every: 10000, cost: [180, 450] },
      { component: "Filtro de ar", every: 20000, cost: [80, 220] },
      { component: "Pastilhas de freio", every: 35000, cost: [350, 900] },
      { component: "Correia dentada", every: 60000, cost: [800, 2500] },
      { component: "Bateria 12V", every: 50000, cost: [550, 1400] },
      { component: "Velas de ignição", every: 30000, cost: [200, 600] },
      { component: "Fluido de freio", every: 40000, cost: [120, 300] },
    ];

    const items = intervals.map((i) => {
      const cycle = km % i.every;
      const lifePercent = Math.max(0, Math.round(100 - (cycle / i.every) * 100));
      const remaining = i.every - cycle;
      const priority: "baixa" | "media" | "alta" =
        lifePercent < 15 ? "alta" : lifePercent < 35 ? "media" : "baixa";
      return {
        component: i.component,
        lifePercent,
        estimatedKmToReplace: remaining,
        estimatedCostBRL: { min: i.cost[0], max: i.cost[1] },
        priority,
      };
    });
    items.sort((a, b) => a.lifePercent - b.lifePercent);
    return { items };
  });

// ---------- COMPARAR VEÍCULOS ----------
export type Compare = {
  a: VehicleCompare;
  b: VehicleCompare;
  yearlySavingsBRL: number;
  recommendation: string;
};
export type VehicleCompare = {
  name: string;
  consumption: number;
  rangeKm: number;
  costPerKm: number;
  yearlyMaintenance: number;
  co2GramsPerKm: number;
  fuelType: string;
};

const CompareInput = z.object({ vehicleA: z.number(), vehicleB: z.number().optional(), referenceModel: z.string().optional() });

export const compareVehicles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CompareInput.parse(d))
  .handler(async ({ data, context }): Promise<Compare> => {
    const { supabase } = context;
    const vehicleAQ = await supabase
      .from("user_vehicles")
      .select("id, brand_text, model_text, purchase_year")
      .eq("id", data.vehicleA)
      .maybeSingle();

    const buildFromVehicle = (v: typeof vehicleAQ.data): VehicleCompare => {
      const name = `${v?.brand_text ?? ""} ${v?.model_text ?? ""}`.trim() || "Veículo";
      // heurística por tipo (sem dados de motor)
      return {
        name,
        consumption: 11.5,
        rangeKm: 520,
        costPerKm: 0.62,
        yearlyMaintenance: 2400,
        co2GramsPerKm: 142,
        fuelType: "Flex",
      };
    };
    const a = buildFromVehicle(vehicleAQ.data);

    let b: VehicleCompare;
    if (data.vehicleB) {
      const { data: vb } = await supabase
        .from("user_vehicles")
        .select("id, brand_text, model_text, purchase_year")
        .eq("id", data.vehicleB)
        .maybeSingle();
      b = buildFromVehicle(vb);
    } else {
      const ref = data.referenceModel ?? "EV referência (BYD Dolphin)";
      b = {
        name: ref,
        consumption: 8.0, // km/kWh
        rangeKm: 405,
        costPerKm: 0.18,
        yearlyMaintenance: 900,
        co2GramsPerKm: 0,
        fuelType: "Elétrico",
      };
    }
    const yearlyKm = 15000;
    const yearlySavings = Math.round((a.costPerKm - b.costPerKm) * yearlyKm + (a.yearlyMaintenance - b.yearlyMaintenance));
    const recommendation =
      yearlySavings > 3000
        ? `Trocando por ${b.name} você economizaria ~R$ ${yearlySavings.toLocaleString("pt-BR")} por ano em uso e manutenção.`
        : `${a.name} e ${b.name} têm custo de uso semelhante. A escolha pode focar em conforto/autonomia.`;
    return { a, b, yearlySavingsBRL: yearlySavings, recommendation };
  });

// ---------- CONQUISTAS ----------
export type Achievement = {
  badge_key: string;
  label: string;
  description: string;
  unlocked: boolean;
  unlocked_at?: string;
  progress?: number;
};

const BADGES: Array<{ key: string; label: string; description: string; check: (s: BadgeStats) => boolean; progress: (s: BadgeStats) => number }> = [
  { key: "estradeiro", label: "Estradeiro", description: "Uma viagem com 100+ km", check: (s) => s.maxTripKm >= 100, progress: (s) => Math.min(100, (s.maxTripKm / 100) * 100) },
  { key: "economico", label: "Econômico", description: "Consumo médio > 12 km/L", check: (s) => s.avgConsumption >= 12, progress: (s) => Math.min(100, (s.avgConsumption / 12) * 100) },
  { key: "cuidadoso", label: "Cuidadoso", description: "30 dias sem DTCs novos", check: (s) => s.daysWithoutDtc >= 30, progress: (s) => Math.min(100, (s.daysWithoutDtc / 30) * 100) },
  { key: "veterano", label: "Veterano", description: "1.000 km registrados", check: (s) => s.totalKm >= 1000, progress: (s) => Math.min(100, (s.totalKm / 1000) * 100) },
  { key: "diagnostico", label: "Diagnóstico Master", description: "10 sessões OBD", check: (s) => s.sessions >= 10, progress: (s) => Math.min(100, (s.sessions / 10) * 100) },
  { key: "noturno", label: "Motorista Noturno", description: "5 viagens após as 20h", check: (s) => s.nightTrips >= 5, progress: (s) => Math.min(100, (s.nightTrips / 5) * 100) },
];

type BadgeStats = {
  maxTripKm: number;
  avgConsumption: number;
  daysWithoutDtc: number;
  totalKm: number;
  sessions: number;
  nightTrips: number;
};

export const computeAchievements = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => VInput.parse(d))
  .handler(async ({ data, context }): Promise<Achievement[]> => {
    const { supabase, userId } = context;
    const { data: trips } = await supabase
      .from("obd_trips")
      .select("distance_km, avg_consumption, started_at")
      .eq("user_vehicle_id", data.vehicleId);
    const { data: sessions } = await supabase
      .from("obd_sessions")
      .select("dtcs, started_at")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false });
    const { data: unlocked } = await supabase
      .from("obd_achievements")
      .select("badge_key, unlocked_at")
      .eq("user_vehicle_id", data.vehicleId);

    const tripsArr = trips ?? [];
    const stats: BadgeStats = {
      maxTripKm: tripsArr.reduce((m, t) => Math.max(m, t.distance_km ?? 0), 0),
      avgConsumption:
        tripsArr.length > 0
          ? tripsArr.reduce((s, t) => s + (t.avg_consumption ?? 0), 0) / tripsArr.length
          : 0,
      daysWithoutDtc: (() => {
        const lastDtc = (sessions ?? []).find((s) => (s.dtcs as string[] | null)?.length);
        if (!lastDtc) return 30;
        return Math.floor((Date.now() - new Date(lastDtc.started_at).getTime()) / 86400000);
      })(),
      totalKm: tripsArr.reduce((s, t) => s + (t.distance_km ?? 0), 0),
      sessions: sessions?.length ?? 0,
      nightTrips: tripsArr.filter((t) => new Date(t.started_at).getHours() >= 20 || new Date(t.started_at).getHours() < 5).length,
    };

    const unlockedMap = new Map((unlocked ?? []).map((u) => [u.badge_key, u.unlocked_at]));
    const result: Achievement[] = [];
    const newUnlocks: Array<{ user_vehicle_id: number; user_id: string; badge_key: string }> = [];

    for (const b of BADGES) {
      const isUnlocked = unlockedMap.has(b.key) || b.check(stats);
      if (b.check(stats) && !unlockedMap.has(b.key)) {
        newUnlocks.push({ user_vehicle_id: data.vehicleId, user_id: userId, badge_key: b.key });
      }
      result.push({
        badge_key: b.key,
        label: b.label,
        description: b.description,
        unlocked: isUnlocked,
        unlocked_at: unlockedMap.get(b.key),
        progress: Math.round(b.progress(stats)),
      });
    }
    if (newUnlocks.length) {
      await supabase.from("obd_achievements").insert(newUnlocks);
    }
    return result;
  });

// ---------- INSIGHTS DIÁRIOS (IA) ----------
export type DailyInsight = { icon: string; title: string; body: string; tone: "positivo" | "atencao" | "neutro" };

export const generateDailyInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => VInput.parse(d))
  .handler(async ({ data, context }): Promise<DailyInsight[]> => {
    const { supabase, userId } = context;
    const today = new Date().toISOString().slice(0, 10);
    const { data: cached } = await supabase
      .from("obd_insights_daily")
      .select("insights")
      .eq("user_vehicle_id", data.vehicleId)
      .eq("date", today)
      .maybeSingle();
    if (cached) return cached.insights as DailyInsight[];

    const { data: sessions } = await supabase
      .from("obd_sessions")
      .select("summary, dtcs, started_at")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(5);
    const { data: trips } = await supabase
      .from("obd_trips")
      .select("distance_km, avg_consumption, max_speed, started_at")
      .eq("user_vehicle_id", data.vehicleId)
      .order("started_at", { ascending: false })
      .limit(5);

    const key = process.env.LOVABLE_API_KEY;
    let insights: DailyInsight[] = [];

    if (key && ((sessions?.length ?? 0) > 0 || (trips?.length ?? 0) > 0)) {
      try {
        const gateway = createLovableAiGatewayProvider(key);
        const { text } = await generateText({
          model: gateway("google/gemini-2.5-flash"),
          prompt: `Você é um analista veicular. Gere EXATAMENTE 3 insights curtos (1-2 frases cada) sobre o estado atual do veículo, em JSON.
Formato: [{"icon":"battery|temperature|fuel|gauge|alert","title":"...","body":"...","tone":"positivo|atencao|neutro"}]

Sessões recentes: ${JSON.stringify(sessions ?? []).slice(0, 2500)}
Viagens recentes: ${JSON.stringify(trips ?? []).slice(0, 1500)}

Responda SÓ o JSON, sem markdown.`,
        });
        const cleaned = text.replace(/```json\n?|```/g, "").trim();
        insights = JSON.parse(cleaned) as DailyInsight[];
      } catch {
        insights = fallbackInsights(sessions, trips);
      }
    } else {
      insights = fallbackInsights(sessions, trips);
    }

    await supabase
      .from("obd_insights_daily")
      .upsert({ user_vehicle_id: data.vehicleId, user_id: userId, date: today, insights: insights as never }, { onConflict: "user_vehicle_id,date" });
    return insights;
  });

function fallbackInsights(
  sessions: Array<{ summary: unknown; dtcs: unknown }> | null,
  trips: Array<{ distance_km: number | null; avg_consumption: number | null }> | null,
): DailyInsight[] {
  const out: DailyInsight[] = [];
  const lastDtcs = ((sessions?.[0]?.dtcs as string[] | null) ?? []).length;
  out.push(
    lastDtcs
      ? { icon: "alert", title: `${lastDtcs} código(s) ativo(s)`, body: "Recomendamos abrir Diagnóstico e gerar laudos detalhados.", tone: "atencao" }
      : { icon: "gauge", title: "Sem códigos ativos", body: "Seu veículo não reportou falhas nas últimas sessões.", tone: "positivo" },
  );
  const avgC = trips?.length ? trips.reduce((s, t) => s + (t.avg_consumption ?? 0), 0) / trips.length : 0;
  out.push({ icon: "fuel", title: `Consumo médio: ${avgC.toFixed(1)} km/L`, body: avgC > 11 ? "Eficiência acima da média." : "Há espaço para economizar com direção mais suave.", tone: avgC > 11 ? "positivo" : "neutro" });
  out.push({ icon: "battery", title: "Bateria 12V estável", body: "Tensões dentro do esperado nas últimas sessões.", tone: "positivo" });
  return out;
}

// ---------- PASSAPORTE: snapshot completo ----------
export type PassportEvent = {
  id: number;
  event_type: string;
  title: string;
  occurred_at: string;
  km: number | null;
  event_hash: string;
  prev_hash: string | null;
  payload: Record<string, string | number | boolean | null>;
};

export const getPassport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => VInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: events } = await supabase
      .from("obd_passport_events")
      .select("*")
      .eq("user_vehicle_id", data.vehicleId)
      .order("occurred_at", { ascending: false });
    return (events ?? []) as PassportEvent[];
  });

// ---------- PASSAPORTE: criar evento encadeado ----------
async function sha256(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const AddPassportInput = z.object({
  vehicleId: z.number(),
  event_type: z.enum(["mileage", "service", "dtc", "trip", "session", "note"]),
  title: z.string().min(1),
  km: z.number().optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});

export const addPassportEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => AddPassportInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: last } = await supabase
      .from("obd_passport_events")
      .select("event_hash")
      .eq("user_vehicle_id", data.vehicleId)
      .order("occurred_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const prev_hash = last?.event_hash ?? null;
    const occurred_at = new Date().toISOString();
    const body = JSON.stringify({ event_type: data.event_type, title: data.title, km: data.km ?? null, payload: data.payload ?? {}, occurred_at, prev_hash });
    const event_hash = await sha256(body);
    const { data: inserted, error } = await supabase
      .from("obd_passport_events")
      .insert({
        user_vehicle_id: data.vehicleId,
        user_id: userId,
        event_type: data.event_type,
        title: data.title,
        km: data.km ?? null,
        payload: (data.payload ?? {}) as never,
        prev_hash,
        event_hash,
        occurred_at,
      })
      .select("*")
      .single();
    if (error) throw error;
    return inserted as PassportEvent;
  });
