// Cron diário: avisa donos de oficina 7 dias antes do vencimento
// da assinatura e no dia da expiração. Idempotente via email_send_log.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/workshop-expiry-scan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { sendWorkshopExpiringEmail, sendWorkshopExpiredEmail } = await import("@/lib/branded-notifications.server");

        const now = new Date();
        const in7 = new Date(now); in7.setUTCDate(now.getUTCDate() + 7); in7.setUTCHours(0, 0, 0, 0);
        const in7End = new Date(in7); in7End.setUTCHours(23, 59, 59, 999);
        const todayStart = new Date(now); todayStart.setUTCHours(0, 0, 0, 0);
        const todayEnd = new Date(now); todayEnd.setUTCHours(23, 59, 59, 999);

        let sent7 = 0, sentExpired = 0, skipped = 0;

        // 1) Vencendo em 7 dias
        const { data: expiring } = await supabaseAdmin
          .from("workshops")
          .select("id, name, owner_user_id, subscription_expires_at, subscription_status")
          .eq("subscription_status", "active")
          .gte("subscription_expires_at", in7.toISOString())
          .lte("subscription_expires_at", in7End.toISOString());

        for (const w of expiring || []) {
          if (!w.owner_user_id) continue;
          const { data: u } = await supabaseAdmin.from("users")
            .select("email, name").eq("id", w.owner_user_id).maybeSingle();
          const email = (u?.email || "").trim().toLowerCase();
          if (!email) continue;
          const label = `workshop_expiring_7d:${w.id}`;
          const { data: prev } = await supabaseAdmin.from("email_send_log")
            .select("id").eq("template_name", label).eq("recipient_email", email).limit(1);
          if (prev && prev.length > 0) { skipped++; continue; }
          if (!w.subscription_expires_at) continue;
          await sendWorkshopExpiringEmail({ to: email, ownerName: u?.name ?? null, workshopName: w.name, expiresAt: w.subscription_expires_at });
          // marca com label específico por workshop
          await supabaseAdmin.from("email_send_log").insert({
            template_name: label, recipient_email: email, status: "sent",
          });
          sent7++;
        }

        // 2) Expirados hoje — marca subscription_status="expired" e avisa
        const { data: expired } = await supabaseAdmin
          .from("workshops")
          .select("id, name, owner_user_id, subscription_expires_at, subscription_status")
          .eq("subscription_status", "active")
          .gte("subscription_expires_at", todayStart.toISOString())
          .lte("subscription_expires_at", todayEnd.toISOString());

        for (const w of expired || []) {
          await supabaseAdmin.from("workshops").update({ subscription_status: "expired" }).eq("id", w.id);
          if (!w.owner_user_id) continue;
          const { data: u } = await supabaseAdmin.from("users")
            .select("email, name").eq("id", w.owner_user_id).maybeSingle();
          const email = (u?.email || "").trim().toLowerCase();
          if (!email) continue;
          const label = `workshop_expired:${w.id}`;
          const { data: prev } = await supabaseAdmin.from("email_send_log")
            .select("id").eq("template_name", label).eq("recipient_email", email).limit(1);
          if (prev && prev.length > 0) { skipped++; continue; }
          await sendWorkshopExpiredEmail({ to: email, ownerName: u?.name ?? null, workshopName: w.name });
          await supabaseAdmin.from("email_send_log").insert({
            template_name: label, recipient_email: email, status: "sent",
          });
          sentExpired++;
        }

        return Response.json({ ok: true, sent7, sentExpired, skipped });
      },
      GET: async () => Response.json({ ok: true, hint: "POST to run workshop expiry scan" }),
    },
  },
});