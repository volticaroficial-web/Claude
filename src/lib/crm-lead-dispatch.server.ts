// Server-only: recebe uma listing_messages.id e, se o vendedor tiver integração
// CRM ativa (user_crm_integrations.enabled), envia um e-mail formatado para o
// e-mail de captação do CRM configurado. Reply-To aponta para o comprador
// para que a resposta do CRM/vendedor caia direto na caixa do lead.
//
// Idempotência: grava em crm_lead_log; o hook de notificação já não invoca
// duas vezes a mesma notificação (checa email_sent_at antes). Além disso,
// verificamos aqui um log prévio para o mesmo listing_message_id.

import type { SupabaseClient } from "@supabase/supabase-js";
import { sendMail } from "./email.server";
import { HUB_URL } from "./email-layout.server";

function esc(s: string | null | undefined): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fullUrl(link: string | null | undefined): string {
  const l = (link || "").trim();
  if (!l) return HUB_URL;
  if (/^https?:\/\//i.test(l)) return l;
  return `${HUB_URL}${l.startsWith("/") ? "" : "/"}${l}`;
}

type ResolvedVendor = {
  authUserId: string;
  listingTitle: string;
  listingLink: string;
};

// Descobre o auth_user_id do vendedor a partir do listing_message.
// Reusa a mesma lógica do trigger notify_listing_message_received.
async function resolveVendorForMessage(
  supabase: SupabaseClient,
  msg: {
    listing_id: number;
    vendor_wp_id: number | null;
    listing_title: string | null;
  },
): Promise<ResolvedVendor | null> {
  let listingTitle = msg.listing_title || "";
  let listingLink = `/classificados/${msg.listing_id}`;

  const { data: ext } = await supabase
    .from("external_listings")
    .select("title, permalink, owner_email, owner_wp_user_id")
    .eq("wp_id", msg.listing_id)
    .maybeSingle();

  if (ext) {
    if (!listingTitle && ext.title) listingTitle = ext.title;
    if (ext.permalink) listingLink = ext.permalink;
  }
  if (!listingTitle) listingTitle = "seu anúncio VoltiCar";

  // 1) via owner_email
  if (ext?.owner_email) {
    const { data: u } = await supabase
      .from("users")
      .select("auth_user_id")
      .ilike("email", ext.owner_email)
      .not("auth_user_id", "is", null)
      .maybeSingle();
    if (u?.auth_user_id) return { authUserId: u.auth_user_id, listingTitle, listingLink };
  }

  // 2) via seller_email_map (vendor_wp_id)
  if (msg.vendor_wp_id) {
    const { data: sm } = await supabase
      .from("seller_email_map")
      .select("email")
      .eq("wp_user_id", msg.vendor_wp_id)
      .eq("active", true)
      .maybeSingle();
    if (sm?.email) {
      const { data: u2 } = await supabase
        .from("users")
        .select("auth_user_id")
        .ilike("email", sm.email)
        .not("auth_user_id", "is", null)
        .maybeSingle();
      if (u2?.auth_user_id) return { authUserId: u2.auth_user_id, listingTitle, listingLink };
    }

    // 3) via workshops (oficinas usam vendor_wp_id = workshops.id)
    const { data: w } = await supabase
      .from("workshops")
      .select("owner_user_id, users:owner_user_id(auth_user_id)")
      .eq("id", msg.vendor_wp_id)
      .maybeSingle();
    const authId = (w as any)?.users?.auth_user_id;
    if (authId) return { authUserId: authId, listingTitle, listingLink };
  }

  return null;
}

export async function dispatchCrmLeadForMessage(
  supabase: SupabaseClient,
  listingMessageId: number | string,
): Promise<{ ok: boolean; skipped?: string; sentTo?: string }> {
  const msgId = Number(listingMessageId);
  if (!Number.isFinite(msgId)) return { ok: false, skipped: "invalid_id" };

  // Idempotência: se já registramos envio (sent/failed/suppressed) para essa mensagem, para.
  const { data: prior } = await supabase
    .from("crm_lead_log")
    .select("id")
    .eq("listing_message_id", msgId)
    .in("status", ["sent", "failed", "suppressed"])
    .limit(1)
    .maybeSingle();
  if (prior) return { ok: true, skipped: "already_dispatched" };

  const { data: msg } = await supabase
    .from("listing_messages")
    .select("id, listing_id, listing_title, sender_id, vendor_wp_id, content, created_at")
    .eq("id", msgId)
    .maybeSingle();
  if (!msg) return { ok: false, skipped: "message_not_found" };

  // Dados do comprador (sender)
  const { data: sender } = await supabase
    .from("users")
    .select("id, auth_user_id, name, email, phone")
    .eq("id", msg.sender_id)
    .maybeSingle();
  const senderEmail = (sender?.email || "").trim().toLowerCase();
  const senderName = sender?.name || (senderEmail ? senderEmail.split("@")[0] : "Interessado");

  const vendor = await resolveVendorForMessage(supabase, {
    listing_id: msg.listing_id,
    vendor_wp_id: msg.vendor_wp_id,
    listing_title: msg.listing_title,
  });
  if (!vendor) return { ok: true, skipped: "vendor_not_resolved" };

  // Se o próprio remetente é o vendedor (resposta dele), não espelha para o CRM.
  if (sender?.auth_user_id && sender.auth_user_id === vendor.authUserId) {
    return { ok: true, skipped: "sender_is_vendor" };
  }

  // Integração ativa?
  const { data: integ } = await supabase
    .from("user_crm_integrations")
    .select("enabled, lead_email")
    .eq("user_id", vendor.authUserId)
    .maybeSingle();
  if (!integ || !integ.enabled || !integ.lead_email) {
    return { ok: true, skipped: "integration_disabled" };
  }

  const recipient = integ.lead_email.trim();
  const subject = `Novo lead VoltiCar — ${senderName} — ${vendor.listingTitle.slice(0, 80)}`;

  const rows: Array<[string, string]> = [
    ["Nome", senderName],
    ["E-mail", senderEmail || "—"],
  ];
  if (sender?.phone) rows.push(["Telefone", String(sender.phone)]);
  rows.push(["Anúncio", vendor.listingTitle]);
  rows.push(["Link", fullUrl(vendor.listingLink)]);
  rows.push(["Recebido em", new Date(msg.created_at || Date.now()).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })]);

  const rowsHtml = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px;background:#F1F5F9;font-weight:600;color:#0F1621;font-size:14px;white-space:nowrap">${esc(k)}</td><td style="padding:6px 12px;color:#334155;font-size:14px">${esc(v)}</td></tr>`,
    )
    .join("");

  const html = `<!DOCTYPE html><html><body style="font-family:Arial,Helvetica,sans-serif;background:#ffffff;margin:0;padding:24px;color:#0F1621">
    <div style="max-width:640px;margin:0 auto;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden">
      <div style="background:#00A94F;color:#ffffff;padding:16px 20px;font-size:16px;font-weight:700">Novo lead — VoltiCar</div>
      <div style="padding:20px">
        <p style="margin:0 0 12px;font-size:15px;color:#0F1621">Você recebeu uma nova mensagem sobre um dos seus anúncios na VoltiCar.</p>
        <table style="width:100%;border-collapse:collapse;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;margin:0 0 16px">${rowsHtml}</table>
        <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#0F1621">Mensagem do interessado</p>
        <blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #00A94F;background:#F8FAFC;border-radius:6px;color:#0F1621;font-size:14px;line-height:1.6;white-space:pre-wrap">${esc(msg.content || "")}</blockquote>
        <p style="margin:0;font-size:12px;color:#64748B">Responda diretamente a este e-mail para falar com o interessado (o <em>Reply-To</em> aponta para o e-mail dele). Este lead foi encaminhado automaticamente pela sua integração CRM VoltiCar.</p>
      </div>
    </div></body></html>`;

  const label = `crm_lead_${msg.listing_id}_${msgId}`;

  try {
    await sendMail({
      to: recipient,
      subject,
      html,
      label,
      replyTo: senderEmail || undefined,
    });
    await supabase.from("crm_lead_log").insert({
      user_id: vendor.authUserId,
      listing_id: msg.listing_id,
      listing_message_id: msgId,
      recipient_email: recipient,
      buyer_email: senderEmail || null,
      status: "sent",
      subject,
    });
    return { ok: true, sentTo: recipient };
  } catch (e) {
    const err = e instanceof Error ? e.message : String(e);
    await supabase.from("crm_lead_log").insert({
      user_id: vendor.authUserId,
      listing_id: msg.listing_id,
      listing_message_id: msgId,
      recipient_email: recipient,
      buyer_email: senderEmail || null,
      status: "failed",
      error: err.slice(0, 1000),
      subject,
    });
    return { ok: false };
  }
}

// Utilitário: dispara um lead-teste (fake) para o e-mail atualmente configurado
// no CRM do usuário. Usado pelo botão "Enviar e-mail de teste".
export async function dispatchCrmTestEmail(
  supabase: SupabaseClient,
  authUserId: string,
  triggeredByAdmin: boolean = false,
): Promise<{ ok: boolean; sentTo?: string; error?: string }> {
  const { data: integ } = await supabase
    .from("user_crm_integrations")
    .select("enabled, lead_email")
    .eq("user_id", authUserId)
    .maybeSingle();
  if (!integ?.lead_email) return { ok: false, error: "no_lead_email" };

  const { data: u } = await supabase
    .from("users")
    .select("email, name")
    .eq("auth_user_id", authUserId)
    .maybeSingle();
  const ownerEmail = (u?.email || "").trim();

  const recipient = integ.lead_email.trim();
  const subject = `Novo lead VoltiCar — TESTE — João da Silva — Nissan Leaf 2022`;
  const html = `<!DOCTYPE html><html><body style="font-family:Arial,Helvetica,sans-serif;background:#ffffff;margin:0;padding:24px;color:#0F1621">
    <div style="max-width:640px;margin:0 auto;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden">
      <div style="background:#F59E0B;color:#ffffff;padding:16px 20px;font-size:16px;font-weight:700">LEAD DE TESTE — Integração CRM VoltiCar</div>
      <div style="padding:20px">
        <p style="margin:0 0 12px;font-size:15px">Este é um <strong>e-mail de teste</strong>${triggeredByAdmin ? " disparado pelo suporte VoltiCar" : ""} para confirmar que seu CRM está recebendo os leads no endereço <strong>${esc(recipient)}</strong>.</p>
        <table style="width:100%;border-collapse:collapse;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;margin:0 0 16px">
          <tr><td style="padding:6px 12px;background:#F1F5F9;font-weight:600;font-size:14px">Nome</td><td style="padding:6px 12px;font-size:14px">João da Silva (teste)</td></tr>
          <tr><td style="padding:6px 12px;background:#F1F5F9;font-weight:600;font-size:14px">E-mail</td><td style="padding:6px 12px;font-size:14px">${esc(ownerEmail || "teste@volticar.com.br")}</td></tr>
          <tr><td style="padding:6px 12px;background:#F1F5F9;font-weight:600;font-size:14px">Anúncio</td><td style="padding:6px 12px;font-size:14px">Nissan Leaf 2022 (exemplo)</td></tr>
        </table>
        <blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #F59E0B;background:#F8FAFC;border-radius:6px;font-size:14px">Olá, tenho interesse no Nissan Leaf. Ainda está disponível?</blockquote>
        <p style="margin:0;font-size:12px;color:#64748B">Se este e-mail chegou no seu CRM como um lead, tudo certo — a partir de agora as mensagens reais dos seus anúncios serão encaminhadas automaticamente.</p>
      </div>
    </div></body></html>`;

  try {
    await sendMail({
      to: recipient,
      subject,
      html,
      label: `crm_test_${authUserId}`,
      replyTo: ownerEmail || undefined,
    });
    await supabase.from("crm_lead_log").insert({
      user_id: authUserId,
      listing_id: null,
      listing_message_id: null,
      recipient_email: recipient,
      buyer_email: ownerEmail || null,
      status: "test",
      subject,
    });
    return { ok: true, sentTo: recipient };
  } catch (e) {
    const err = e instanceof Error ? e.message : String(e);
    await supabase.from("crm_lead_log").insert({
      user_id: authUserId,
      listing_id: null,
      listing_message_id: null,
      recipient_email: recipient,
      buyer_email: ownerEmail || null,
      status: "failed",
      error: err.slice(0, 1000),
      subject,
    });
    return { ok: false, error: err };
  }
}

// Notifica o próprio usuário que o admin alterou o e-mail do CRM dele.
export async function notifyUserCrmChangedByAdmin(
  supabase: SupabaseClient,
  authUserId: string,
  newEmail: string | null,
  newEnabled: boolean,
): Promise<void> {
  const { data: u } = await supabase
    .from("users")
    .select("email, name")
    .eq("auth_user_id", authUserId)
    .maybeSingle();
  const userEmail = (u?.email || "").trim();
  if (!userEmail) return;
  const name = u?.name || userEmail.split("@")[0];

  const statusLine = newEnabled
    ? `A integração está <strong>ativa</strong> e enviando para <strong>${esc(newEmail || "—")}</strong>.`
    : `A integração está <strong>inativa</strong> no momento.`;

  const html = `<!DOCTYPE html><html><body style="font-family:Arial,Helvetica,sans-serif;background:#ffffff;margin:0;padding:24px;color:#0F1621">
    <div style="max-width:640px;margin:0 auto;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden">
      <div style="background:#00A94F;color:#ffffff;padding:16px 20px;font-size:16px;font-weight:700">Sua integração CRM foi atualizada</div>
      <div style="padding:20px">
        <p style="margin:0 0 12px;font-size:15px">Olá, ${esc(name)}!</p>
        <p style="margin:0 0 12px;font-size:14px">O suporte VoltiCar atualizou a configuração da sua <strong>Integração CRM por e-mail</strong> a seu pedido ou para corrigir um problema de entrega.</p>
        <p style="margin:0 0 12px;font-size:14px">${statusLine}</p>
        <p style="margin:0 0 12px;font-size:13px;color:#64748B">Se você não reconhece esta alteração, entre em contato conosco pelo <a href="mailto:contato@volticar.com.br" style="color:#00A94F">contato@volticar.com.br</a>. Você pode revisar ou desativar a integração a qualquer momento no seu painel, em <em>Meu Painel &rarr; Integrações CRM</em>.</p>
        <p style="margin:20px 0 0;font-size:12px;color:#64748B">— Equipe VoltiCar</p>
      </div>
    </div></body></html>`;

  try {
    await sendMail({
      to: userEmail,
      subject: "VoltiCar — sua integração CRM foi atualizada pelo suporte",
      html,
      label: `crm_admin_change_${authUserId}`,
    });
  } catch (e) {
    console.error("[crm] notify admin change falhou:", e);
  }
}