// Cron diário: envia e-mail de aniversário de cadastro do veículo
// na garagem (created_at com mesmo dia/mês, pelo menos 1 ano atrás).
// Idempotente via email_send_log com label por ano.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/vehicle-anniversary-scan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { sendVehicleAnniversaryEmail } = await import("@/lib/branded-notifications.server");

        const now = new Date();
        const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
        const dd = String(now.getUTCDate()).padStart(2, "0");

        // Busca todos veículos cadastrados há pelo menos ~360 dias e filtra em memória
        const cutoff = new Date(now); cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1); cutoff.setUTCDate(cutoff.getUTCDate() + 5);
        const { data: vehicles } = await supabaseAdmin
          .from("user_vehicles")
          .select("id, user_id, nickname, brand_text, model_text, license_plate, created_at")
          .lte("created_at", cutoff.toISOString());

        let sent = 0, skipped = 0;

        for (const v of vehicles || []) {
          const created = new Date(v.created_at);
          const vmm = String(created.getUTCMonth() + 1).padStart(2, "0");
          const vdd = String(created.getUTCDate()).padStart(2, "0");
          if (vmm !== mm || vdd !== dd) continue;
          const years = now.getUTCFullYear() - created.getUTCFullYear();
          if (years < 1) continue;

          const { data: u } = await supabaseAdmin.from("users")
            .select("email, name").eq("id", v.user_id).maybeSingle();
          const email = (u?.email || "").trim().toLowerCase();
          if (!email) continue;

          const label = `vehicle_anniversary:${v.id}:${years}`;
          const { data: prev } = await supabaseAdmin.from("email_send_log")
            .select("id").eq("template_name", label).eq("recipient_email", email).limit(1);
          if (prev && prev.length > 0) { skipped++; continue; }

          const vehicleLabel = v.nickname || `${v.brand_text || ""} ${v.model_text || ""}`.trim() || v.license_plate || `Veículo #${v.id}`;
          await sendVehicleAnniversaryEmail({ to: email, name: u?.name ?? null, vehicleLabel, years, vehicleId: v.id });
          await supabaseAdmin.from("email_send_log").insert({
            template_name: label, recipient_email: email, status: "sent",
          });
          sent++;
        }

        return Response.json({ ok: true, sent, skipped });
      },
      GET: async () => Response.json({ ok: true, hint: "POST to run vehicle anniversary scan" }),
    },
  },
});