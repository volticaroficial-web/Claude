/**
 * Endpoint público chamado pelo trigger trg_dispatch_user_notification_push
 * sempre que uma nova linha entra em user_notifications.
 *
 * Lê a notificação, envia push nativo (FCM/APNs) para todos os aparelhos
 * do usuário e marca push_sent_at para evitar reenvio.
 *
 * Idempotente: se push_sent_at já estiver preenchido, ignora.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/dispatch-notification-push")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        let body: { notification_id?: string | number } = {};
        try {
          body = (await request.json()) as { notification_id?: string | number };
        } catch {
          return Response.json({ ok: false, error: "invalid body" }, { status: 400 });
        }
        const notificationId =
          body.notification_id != null ? String(body.notification_id) : "";
        if (!notificationId) {
          return Response.json({ ok: false, error: "missing notification_id" }, { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: notif, error } = await supabaseAdmin
          .from("user_notifications")
          .select("id, user_id, actor_id, type, title, body, link, post_id, push_sent_at, email_sent_at")
          .eq("id", notificationId)
          .maybeSingle();

        if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
        if (!notif) return Response.json({ ok: false, error: "not found" }, { status: 404 });

        const alreadyPushed = !!(notif as { push_sent_at?: string | null }).push_sent_at;
        const alreadyEmailed = !!(notif as { email_sent_at?: string | null }).email_sent_at;

        // Dispara e-mail branded (idempotente por email_sent_at)
        let emailResult: { ok: boolean; skipped?: string; sentTo?: string } = { ok: true, skipped: "already_sent" };
        if (!alreadyEmailed) {
          try {
            const { dispatchNotificationEmail } = await import("@/lib/notification-email-dispatch.server");
            emailResult = await dispatchNotificationEmail(supabaseAdmin, notif as any);
          } catch (e) {
            console.error("[dispatch-notification-push] email erro", e);
          }
        }

        if (alreadyPushed) {
          return Response.json({ ok: true, skipped: "push_already_sent", email: emailResult });
        }

        const n = notif as {
          id: number | string;
          user_id: string;
          type: string;
          title: string;
          body: string | null;
          link: string | null;
        };

        try {
          const { sendPushToUser } = await import("@/lib/push-send.server");
          const result = await sendPushToUser(supabaseAdmin, {
            userId: n.user_id,
            title: n.title,
            body: n.body || "Você tem uma nova notificação na VoltiCar.",
            link: n.link ?? "/",
            data: { kind: n.type, notification_id: String(n.id) },
          });
          // Só marca como enviado quando ao menos um aparelho aceitou —
          // assim uma falha do Firebase não "silencia" reenvios futuros.
          if (result.sent > 0) {
            await supabaseAdmin
              .from("user_notifications")
              .update({ push_sent_at: new Date().toISOString() })
              .eq("id", notificationId);
          }
          return Response.json({ ok: result.sent > 0, email: emailResult, ...result });
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          console.error("[dispatch-notification-push] erro", msg);
          return Response.json({ ok: false, error: msg }, { status: 500 });
        }
      },
      GET: async () =>
        Response.json({ ok: true, hint: "POST { notification_id } to dispatch" }),
    },
  },
});
