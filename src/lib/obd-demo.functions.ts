import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { DtcLaudo } from "@/lib/obd-ai.functions";

// ============================================================
// Demo data seeder — popula dados fake para o usuário enxergar
// como a página OBD Pro funciona sem precisar de um dongle real.
//
// Todas as inserções são marcadas com a tag [DEMO] em campos
// de texto / notes / summary.tag para que possam ser removidas
// depois com clearObdDemo.
// ============================================================

const Input = z.object({ vehicleId: z.number() });

const DEMO_TAG = "[DEMO]";

const DEMO_DTCS: { code: string; laudo: DtcLaudo }[] = [
  {
    code: "P0420",
    laudo: {
      code: "P0420",
      title: "Eficiência do catalisador abaixo do limite (Banco 1)",
      severity: "media",
      description:
        "O catalisador não está convertendo gases poluentes com eficiência suficiente. O motor continua funcionando, mas a emissão aumenta e o consumo pode subir levemente.",
      symptoms: ["Luz da injeção acesa", "Leve aumento de consumo", "Cheiro de ovo podre no escape"],
      probableCauses: [
        "Catalisador desgastado pelo tempo de uso",
        "Sonda lambda traseira com leitura errada",
        "Vazamento de escape antes do catalisador",
      ],
      recommendedParts: ["Catalisador original ou homologado", "Sonda lambda pós-catalisador"],
      estimatedCostBRL: { min: 1200, max: 3500 },
      urgency: "agendar logo",
      diyFriendly: false,
    },
  },
  {
    code: "P0171",
    laudo: {
      code: "P0171",
      title: "Mistura ar/combustível pobre (Banco 1)",
      severity: "alta",
      description:
        "O motor está recebendo mais ar do que combustível. Isso pode causar perda de potência, falhas e, se ignorado, dano em pistões e catalisador.",
      symptoms: ["Marcha lenta instável", "Falhas em aceleração", "Estouros no escape"],
      probableCauses: [
        "Vazamento de ar na admissão (mangueira PCV)",
        "MAF sujo ou com leitura baixa",
        "Bico injetor entupido",
        "Bomba de combustível com pressão baixa",
      ],
      recommendedParts: ["Limpador de MAF", "Kit de juntas de admissão", "Limpeza de bicos"],
      estimatedCostBRL: { min: 150, max: 900 },
      urgency: "agendar logo",
      diyFriendly: true,
    },
  },
];

export const seedObdDemo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Confirma posse do veículo (RLS já valida, mas garantimos)
    const { data: vehicle, error: vErr } = await supabase
      .from("user_vehicles")
      .select("id")
      .eq("id", data.vehicleId)
      .maybeSingle();
    if (vErr || !vehicle) throw new Error("Veículo não encontrado");

    const now = Date.now();
    const day = 86400000;

    // ---------- Sessões OBD (3) com VIN, DTCs e summary ----------
    const sessionsToInsert = [
      {
        user_vehicle_id: data.vehicleId,
        started_at: new Date(now - 2 * day).toISOString(),
        ended_at: new Date(now - 2 * day + 1800_000).toISOString(),
        vin: "9BWZZZ377VT004251",
        protocol: "ISO 15765-4 (CAN 11/500)",
        dtcs: ["P0420", "P0171"],
        notes: `${DEMO_TAG} Sessão de demonstração`,
        summary: {
          tag: DEMO_TAG,
          "010C": { label: "RPM", unit: "rpm", value: 1850, min: 720, max: 4200 },
          "010D": { label: "Velocidade", unit: "km/h", value: 62, min: 0, max: 118 },
          "0105": { label: "Temp. líquido", unit: "°C", value: 91, min: 38, max: 97 },
          "0142": { label: "Tensão módulo", unit: "V", value: 13.9, min: 12.1, max: 14.3 },
          "010F": { label: "Temp. admissão", unit: "°C", value: 34, min: 28, max: 41 },
          "0111": { label: "Borboleta", unit: "%", value: 22, min: 14, max: 86 },
        },
      },
      {
        user_vehicle_id: data.vehicleId,
        started_at: new Date(now - 7 * day).toISOString(),
        ended_at: new Date(now - 7 * day + 2400_000).toISOString(),
        vin: "9BWZZZ377VT004251",
        protocol: "ISO 15765-4 (CAN 11/500)",
        dtcs: ["P0420"],
        notes: `${DEMO_TAG} Sessão de demonstração`,
        summary: {
          tag: DEMO_TAG,
          "010C": { label: "RPM", unit: "rpm", value: 2100, min: 740, max: 5100 },
          "010D": { label: "Velocidade", unit: "km/h", value: 71, min: 0, max: 132 },
          "0105": { label: "Temp. líquido", unit: "°C", value: 94, min: 41, max: 101 },
          "0142": { label: "Tensão módulo", unit: "V", value: 13.7, min: 12.0, max: 14.2 },
        },
      },
      {
        user_vehicle_id: data.vehicleId,
        started_at: new Date(now - 21 * day).toISOString(),
        ended_at: new Date(now - 21 * day + 1500_000).toISOString(),
        vin: "9BWZZZ377VT004251",
        protocol: "ISO 15765-4 (CAN 11/500)",
        dtcs: [],
        notes: `${DEMO_TAG} Sessão de demonstração`,
        summary: {
          tag: DEMO_TAG,
          "010C": { label: "RPM", unit: "rpm", value: 1620, min: 700, max: 3800 },
          "010D": { label: "Velocidade", unit: "km/h", value: 48, min: 0, max: 95 },
          "0105": { label: "Temp. líquido", unit: "°C", value: 89, min: 36, max: 94 },
          "0142": { label: "Tensão módulo", unit: "V", value: 14.0, min: 12.3, max: 14.4 },
        },
      },
    ];

    const { data: insertedSessions, error: sErr } = await supabase
      .from("obd_sessions")
      .insert(sessionsToInsert)
      .select("id, started_at");
    if (sErr) throw new Error("Falha ao inserir sessões: " + sErr.message);

    // ---------- Amostras detalhadas para a sessão mais recente ----------
    if (insertedSessions && insertedSessions[0]) {
      const sid = insertedSessions[0].id;
      const baseTs = new Date(insertedSessions[0].started_at).getTime();
      const samples: Array<{
        session_id: number;
        ts: string;
        pid: string;
        value_num: number;
        value_text: string;
      }> = [];
      for (let i = 0; i < 60; i++) {
        const ts = new Date(baseTs + i * 1500).toISOString();
        const rpm = 800 + Math.round(1200 * Math.sin(i / 5) + Math.random() * 400 + i * 30);
        const speed = Math.max(0, Math.round(40 + 30 * Math.sin(i / 7) + Math.random() * 10));
        const temp = Math.round(70 + i * 0.4 + Math.random() * 2);
        const volt = Number((13.6 + Math.sin(i / 9) * 0.4).toFixed(2));
        samples.push(
          { session_id: sid, ts, pid: "010C", value_num: rpm, value_text: String(rpm) },
          { session_id: sid, ts, pid: "010D", value_num: speed, value_text: String(speed) },
          { session_id: sid, ts, pid: "0105", value_num: temp, value_text: String(temp) },
          { session_id: sid, ts, pid: "0142", value_num: volt, value_text: String(volt) },
        );
      }
      await supabase.from("obd_samples").insert(samples);
    }

    // ---------- Viagens (4) com rota fake ao redor de SP ----------
    const tripsBase = [
      { daysAgo: 1, dist: 18.4, dur: 1620, avg: 41, max: 88, cons: 11.8, idle: 180, maxT: 92 },
      { daysAgo: 3, dist: 7.2, dur: 720, avg: 36, max: 64, cons: 9.4, idle: 240, maxT: 89 },
      { daysAgo: 9, dist: 142.6, dur: 6900, avg: 74, max: 121, cons: 14.2, idle: 90, maxT: 96 },
      { daysAgo: 16, dist: 23.1, dur: 1980, avg: 42, max: 92, cons: 12.1, idle: 210, maxT: 91 },
    ];
    const trips = tripsBase.map((t) => {
      const start = now - t.daysAgo * day;
      const end = start + t.dur * 1000;
      const points: [number, number][] = [];
      const lat0 = -23.561 + Math.random() * 0.02;
      const lng0 = -46.656 + Math.random() * 0.02;
      for (let i = 0; i < 12; i++) {
        points.push([
          lng0 + Math.sin(i / 3) * 0.03 + i * 0.004,
          lat0 + Math.cos(i / 4) * 0.02 + i * 0.003,
        ]);
      }
      return {
        user_vehicle_id: data.vehicleId,
        user_id: userId,
        started_at: new Date(start).toISOString(),
        ended_at: new Date(end).toISOString(),
        distance_km: t.dist,
        duration_s: t.dur,
        avg_speed: t.avg,
        max_speed: t.max,
        avg_consumption: t.cons,
        idle_time_s: t.idle,
        max_temp: t.maxT,
        route_geojson: { type: "LineString", coordinates: points } as never,
        summary: { tag: DEMO_TAG } as never,
      };
    });
    const { error: tErr } = await supabase.from("obd_trips").insert(trips);
    if (tErr) throw new Error("Falha ao inserir viagens: " + tErr.message);

    // ---------- Laudos DTC cacheados ----------
    for (const d of DEMO_DTCS) {
      await supabase
        .from("obd_dtc_laudos")
        .upsert(
          {
            user_vehicle_id: data.vehicleId,
            user_id: userId,
            dtc: d.code,
            laudo_json: { ...d.laudo, _demo: true } as never,
          },
          { onConflict: "user_vehicle_id,dtc" },
        );
    }

    // ---------- Relatório IA exemplo ----------
    const reportMd = `## Resumo executivo
Veículo operou **184 km** nos últimos 30 dias com **3 sessões OBD** e **4 viagens registradas**. Health score atual: **78/100**.

## Comportamento de condução
- Velocidade média: **48 km/h**, máxima registrada **121 km/h** na viagem de longa distância.
- Tempo em marcha lenta: ~12 min — dentro do esperado para uso urbano.
- Consumo médio combinado: **11.9 km/L**.

## Saúde mecânica
- **P0420** persistente nas 2 últimas sessões → catalisador perdendo eficiência.
- **P0171** apareceu na sessão mais recente → suspeita de mistura pobre, monitorar.
- Bateria estável em **13.7–14.0V** com motor ligado. OK.
- Temperatura do líquido chegou a **101°C** na viagem longa — limite superior, atenção em dias quentes.

## Suspeitas e alertas
> ⚠️ A combinação P0420 + P0171 sugere também verificar a sonda lambda dianteira, pois leituras incorretas afetam ambos os códigos.

## Recomendações prioritárias
1. **Limpeza de bicos injetores** e verificação da mangueira PCV — custo baixo, resolve P0171 em ~70% dos casos.
2. **Avaliação do catalisador** em oficina especializada.
3. Próxima **troca de óleo** estimada em ~1.500 km.

## Previsão para os próximos 30 dias
Mantendo o padrão atual de uso (~190 km/mês), o P0420 deve agravar gradualmente. Sem intervenção, risco de reprovação em inspeção veicular nos próximos 2–3 meses.

---
*Relatório de demonstração gerado automaticamente.*`;

    await supabase.from("obd_ai_reports").insert({
      user_vehicle_id: data.vehicleId,
      user_id: userId,
      report_type: "monthly",
      title: `${DEMO_TAG} Relatório mensal exemplo`,
      content_md: reportMd,
    });

    // ---------- Passaporte (eventos encadeados) ----------
    async function sha256(input: string): Promise<string> {
      const enc = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest("SHA-256", enc);
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    }
    const passportSeeds = [
      { event_type: "service", title: "Troca de óleo e filtro (5W30 sintético)", km: 58200, daysAgo: 95 },
      { event_type: "session", title: "Sessão OBD — 0 falhas", km: 60400, daysAgo: 21 },
      { event_type: "trip",    title: "Viagem São Paulo → Campinas (142 km)", km: 61100, daysAgo: 9 },
      { event_type: "dtc",     title: "Detectado código P0420 (catalisador)", km: 61350, daysAgo: 7 },
      { event_type: "service", title: "Rodízio de pneus e alinhamento", km: 61480, daysAgo: 5 },
      { event_type: "session", title: "Sessão OBD — P0420 + P0171 ativos", km: 61650, daysAgo: 2 },
    ];
    let prevHash: string | null = null;
    const passportRows: Array<{
      user_vehicle_id: number; user_id: string; event_type: string; title: string;
      km: number | null; payload: object; prev_hash: string | null; event_hash: string; occurred_at: string;
    }> = [];
    for (const ev of passportSeeds) {
      const occurred_at = new Date(now - ev.daysAgo * day).toISOString();
      const payload = { tag: DEMO_TAG };
      const body = JSON.stringify({ event_type: ev.event_type, title: ev.title, km: ev.km, payload, occurred_at, prev_hash: prevHash });
      const event_hash = await sha256(body);
      passportRows.push({
        user_vehicle_id: data.vehicleId, user_id: userId,
        event_type: ev.event_type, title: ev.title, km: ev.km,
        payload, prev_hash: prevHash, event_hash, occurred_at,
      });
      prevHash = event_hash;
    }
    await supabase.from("obd_passport_events").insert(passportRows as never);

    return {
      ok: true,
      sessions: insertedSessions?.length ?? 0,
      trips: trips.length,
      laudos: DEMO_DTCS.length,
      passport: passportRows.length,
    };
  });

export const clearObdDemo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;

    // Sessões demo (samples caem em cascade)
    await supabase
      .from("obd_sessions")
      .delete()
      .eq("user_vehicle_id", data.vehicleId)
      .like("notes", `${DEMO_TAG}%`);

    // Viagens demo (filtramos por summary->>tag)
    await supabase
      .from("obd_trips")
      .delete()
      .eq("user_vehicle_id", data.vehicleId)
      .filter("summary->>tag", "eq", DEMO_TAG);

    // Laudos demo
    const { data: laudos } = await supabase
      .from("obd_dtc_laudos")
      .select("id, laudo_json")
      .eq("user_vehicle_id", data.vehicleId);
    const demoLaudoIds = (laudos ?? [])
      .filter((l) => (l.laudo_json as { _demo?: boolean } | null)?._demo)
      .map((l) => l.id);
    if (demoLaudoIds.length) {
      await supabase.from("obd_dtc_laudos").delete().in("id", demoLaudoIds);
    }

    // Relatórios demo
    await supabase
      .from("obd_ai_reports")
      .delete()
      .eq("user_vehicle_id", data.vehicleId)
      .like("title", `${DEMO_TAG}%`);

    // Passaporte demo
    await supabase
      .from("obd_passport_events")
      .delete()
      .eq("user_vehicle_id", data.vehicleId)
      .filter("payload->>tag", "eq", DEMO_TAG);

    // Conquistas demo (todas as do veículo)
    await supabase.from("obd_achievements").delete().eq("user_vehicle_id", data.vehicleId);

    // Insights cache
    await supabase.from("obd_insights_daily").delete().eq("user_vehicle_id", data.vehicleId);

    return { ok: true };
  });
