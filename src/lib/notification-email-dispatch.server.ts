// Server-only: recebe uma linha de user_notifications e envia e-mail branded
// baseado no `type`. Usado pelo endpoint /api/public/hooks/dispatch-notification-push
// para cobrir de forma automática comentários/replies do fórum, mensagens,
// recalls, relatórios prontos, pagamentos e novos DTCs no OBD.
//
// Idempotente via coluna user_notifications.email_sent_at.

import type { SupabaseClient } from "@supabase/supabase-js";
import { sendMail } from "./email.server";
import { brandedEmail, HUB_URL } from "./email-layout.server";

type Notif = {
  id: number | string;
  user_id: string;
  actor_id?: string | null;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  post_id?: number | string | null;
};

const TYPES_WITH_EMAIL = new Set([
  "comment",
  "reply",
  "like_digest",
  "recall",
  "vehicle_report_ready",
  "payment_approved",
  "obd_new_dtc",
  "listing_sold",
  "maintenance_due",
  "obd_soh_critical",
  "admin_reply",
]);

// Tipos de conversa: o e-mail é enviado UMA única vez por conversa,
// pela rota /api/listing-messages (que tem os dados do remetente).
// Aqui eles ficam de fora para não duplicar o envio.

function esc(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fullUrl(link: string | null | undefined): string {
  const l = (link || "/").trim();
  if (/^https?:\/\//i.test(l)) return l;
  return `${HUB_URL}${l.startsWith("/") ? "" : "/"}${l}`;
}

const CTA_LABELS: Record<string, string> = {
  comment: "Ver post no fórum",
  reply: "Ver conversa",
  like_digest: "Ver posts curtidos",
  chat_message: "Abrir mensagens",
  listing_message: "Abrir mensagens",
  recall: "Ver detalhes do recall",
  vehicle_report_ready: "Abrir relatório",
  payment_approved: "Ver pagamentos",
  obd_new_dtc: "Ver diagnóstico OBD",
  listing_sold: "Ver classificado",
  maintenance_due: "Ver garagem",
  obd_soh_critical: "Ver diagnóstico OBD",
  admin_reply: "Abrir VoltiCar",
};

export async function dispatchNotificationEmail(
  supabaseAdmin: SupabaseClient,
  notif: Notif,
): Promise<{ ok: boolean; skipped?: string; sentTo?: string }> {
  if (!TYPES_WITH_EMAIL.has(notif.type)) return { ok: true, skipped: "type_not_emailable" };

  // Resolve destinatário
  const { data: user } = await supabaseAdmin
    .from("users")
    .select("email, name")
    .eq("auth_user_id", notif.user_id)
    .maybeSingle();
  const email = (user?.email || "").trim().toLowerCase();
  if (!email) return { ok: false, skipped: "no_email" };
  const name = user?.name || email.split("@")[0];

  // Nome do ator (se houver) — melhora o intro
  let actorName: string | null = null;
  if (notif.actor_id) {
    const { data: actor } = await supabaseAdmin
      .from("users")
      .select("name, email")
      .eq("auth_user_id", notif.actor_id)
      .maybeSingle();
    actorName = actor?.name || (actor?.email ? String(actor.email).split("@")[0] : null);
  }

  const intro = actorName
    ? `<strong>${esc(actorName)}</strong> — ${esc(notif.title.replace(/^\p{Emoji}+\s*/u, ""))}`
    : esc(notif.title.replace(/^\p{Emoji}+\s*/u, ""));

  const contentHtml = notif.body
    ? `<blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #00A94F;background:#F8FAFC;border-radius:6px;color:#0F1621;font-size:14px;line-height:1.6;white-space:pre-wrap">${esc(notif.body)}</blockquote>`
    : "";

  const html = brandedEmail({
    heading: notif.title,
    greeting: `Olá, ${name}!`,
    intro,
    contentHtml,
    cta: { label: CTA_LABELS[notif.type] || "Abrir na VoltiCar", url: fullUrl(notif.link) },
    footerNote:
      "Você pode ajustar suas preferências de notificação a qualquer momento no seu painel VoltiCar.",
  });

  try {
    await sendMail({
      to: email,
      subject: `VoltiCar — ${notif.title}`,
      html,
      label: `notif_${notif.type}_${notif.id}`,
    });
    await supabaseAdmin
      .from("user_notifications")
      .update({ email_sent_at: new Date().toISOString() })
      .eq("id", notif.id as any);
    return { ok: true, sentTo: email };
  } catch (e) {
    console.error("[notif-email] falhou:", e);
    return { ok: false };
  }
}
