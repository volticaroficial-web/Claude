// Cron diário: varre service_records + maintenance_templates e cria
// user_notifications tipo 'maintenance_due' para veículos onde o próximo
// serviço vence em 30 ou 7 dias. Idempotente via maintenance_due_sent.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/maintenance-due-scan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Todos os service_records com template associado
        const { data: recs, error } = await supabaseAdmin
          .from("service_records")
          .select("id, user_vehicle_id, serviced_at, km_at_service, title, maintenance_template_id")
          .not("maintenance_template_id", "is", null)
          .not("serviced_at", "is", null);
        if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

        const tplIds = Array.from(new Set((recs || []).map(r => r.maintenance_template_id).filter(Boolean))) as number[];
        const vehIds = Array.from(new Set((recs || []).map(r => r.user_vehicle_id).filter(Boolean))) as number[];
        if (tplIds.length === 0 || vehIds.length === 0) return Response.json({ ok: true, created: 0, skipped: 0, scanned: 0 });

        const { data: tpls } = await supabaseAdmin
          .from("maintenance_templates")
          .select("id, title, interval_months, interval_km")
          .in("id", tplIds);
        const tplMap = new Map((tpls || []).map(t => [t.id, t]));

        const { data: vehs } = await supabaseAdmin
          .from("user_vehicles")
          .select("id, user_id, nickname, brand_text, model_text, current_km")
          .in("id", vehIds);
        const vehMap = new Map((vehs || []).map(v => [v.id, v]));

        const userIds = Array.from(new Set((vehs || []).map(v => v.user_id).filter(Boolean))) as number[];
        const { data: users } = await supabaseAdmin
          .from("users")
          .select("id, auth_user_id, email")
          .in("id", userIds);
        const userMap = new Map((users || []).map(u => [u.id, u]));

        const now = new Date();
        const D30 = 30, D7 = 7;
        let created = 0, skipped = 0;

        // Para cada veículo+template, pegar o serviço mais recente
        const latestByPair = new Map<string, any>();
        for (const r of recs || []) {
          const key = `${r.user_vehicle_id}:${r.maintenance_template_id}`;
          const prev = latestByPair.get(key);
          if (!prev || new Date(r.serviced_at!) > new Date(prev.serviced_at!)) {
            latestByPair.set(key, r);
          }
        }

        for (const r of latestByPair.values()) {
          const tpl = tplMap.get(r.maintenance_template_id);
          const veh = vehMap.get(r.user_vehicle_id);
          const auth = veh ? userMap.get(veh.user_id)?.auth_user_id : null;
          if (!auth || !tpl?.interval_months) continue;

          const serviced = new Date(r.serviced_at);
          const dueAt = new Date(serviced);
          dueAt.setMonth(dueAt.getMonth() + Number(tpl.interval_months));
          const daysLeft = Math.ceil((dueAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

          let windowDays = 0;
          if (daysLeft <= D7 && daysLeft >= 0) windowDays = D7;
          else if (daysLeft <= D30 && daysLeft > D7) windowDays = D30;
          else continue;

          // Idempotência
          const { data: sent } = await supabaseAdmin
            .from("maintenance_due_sent")
            .select("id")
            .eq("user_vehicle_id", r.user_vehicle_id)
            .eq("maintenance_template_id", r.maintenance_template_id)
            .eq("window_days", windowDays)
            .maybeSingle();
          if (sent) { skipped++; continue; }

          const label = veh?.nickname || `${veh?.brand_text || ""} ${veh?.model_text || ""}`.trim() || "seu veículo";
          const dateStr = dueAt.toLocaleDateString("pt-BR");

          const { error: insErr } = await supabaseAdmin
            .from("user_notifications")
            .insert({
              user_id: auth,
              type: "maintenance_due",
              title: `🔧 Manutenção vencendo em ${daysLeft} dia${daysLeft === 1 ? "" : "s"}`,
              body: `${tpl.title} de ${label} vence em ${dateStr}. Programe seu atendimento com antecedência.`,
              link: `/garagem/veiculo/${r.user_vehicle_id}`,
            });
          if (insErr) continue;

          await supabaseAdmin.from("maintenance_due_sent").insert({
            user_vehicle_id: r.user_vehicle_id,
            maintenance_template_id: r.maintenance_template_id,
            window_days: windowDays,
          });
          created++;
        }

        return Response.json({ ok: true, created, skipped, scanned: latestByPair.size });
      },
      GET: async () => Response.json({ ok: true, hint: "POST to trigger scan" }),
    },
  },
});
