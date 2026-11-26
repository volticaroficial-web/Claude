// Server-only: envia e-mails transacionais VoltiCar pela fila oficial
// (`transactional_emails` do pgmq) — o dispatcher /lovable/email/queue/process
// consome, envia via Lovable Emails (notify.volticar.com.br) e loga em
// public.email_send_log.
//
// SMTP direto (nodemailer) NÃO funciona no runtime do site (Cloudflare Workers
// bloqueia conexões TCP arbitrárias). Todas as chamadas antigas a sendMail()
// continuam funcionando sem alteração — apenas mudou o transporte por baixo.
import { createClient } from "@supabase/supabase-js";
import { brandedEmail, HUB_URL } from "./email-layout.server";

const SENDER_DOMAIN = "notify.volticar.com.br";
const FROM_DOMAIN = "volticar.com.br";
const SITE_NAME = "VoltiCar";

function getServiceClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase service env vars ausentes");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  label?: string;
  replyTo?: string;
}): Promise<{ messageId: string }> {
  const supabase = getServiceClient();
  const messageId = (globalThis.crypto as any)?.randomUUID?.() ??
    `vc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const label = opts.label || "transactional";
  const recipient = opts.to.trim().toLowerCase();

  // Respeita supressões (bounce/reclamação/unsubscribe)
  const { data: suppressed } = await supabase
    .from("suppressed_emails")
    .select("id")
    .eq("email", recipient)
    .maybeSingle();
  if (suppressed) {
    await supabase.from("email_send_log").insert({
      message_id: messageId,
      template_name: label,
      recipient_email: recipient,
      status: "suppressed",
    });
    return { messageId };
  }

  // unsubscribe_token é obrigatório para e-mails transacionais:
  // reutiliza o token do destinatário ou cria um novo.
  let unsubscribeToken: string | null = null;
  const { data: existingToken } = await supabase
    .from("email_unsubscribe_tokens")
    .select("token")
    .eq("email", recipient)
    .is("used_at", null)
    .maybeSingle();
  if (existingToken?.token) {
    unsubscribeToken = existingToken.token;
  } else {
    const newToken = (globalThis.crypto as any)?.randomUUID?.() ??
      `ut-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    const { error: tokErr } = await supabase
      .from("email_unsubscribe_tokens")
      .insert({ token: newToken, email: recipient });
    if (!tokErr) unsubscribeToken = newToken;
  }

  // Loga como pending antes de enfileirar (mesma convenção da webhook de auth)
  await supabase.from("email_send_log").insert({
    message_id: messageId,
    template_name: label,
    recipient_email: recipient,
    status: "pending",
  });


  // A API de envio exige `text` — gera fallback simples a partir do HTML.
  const textFallback =
    opts.text ||
    opts.html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

  const payload = {
    message_id: messageId,
    to: recipient,
    from: `${SITE_NAME} <noreply@${FROM_DOMAIN}>`,
    sender_domain: SENDER_DOMAIN,
    subject: opts.subject,
    html: opts.html,
    text: textFallback,
    purpose: "transactional",
    label,
    // Obrigatório: a API de envio exige idempotency_key para e-mails
    // transacionais (sem run_id). Usamos o próprio message_id.
    idempotency_key: messageId,
    unsubscribe_token: unsubscribeToken,
    reply_to: opts.replyTo?.trim() || undefined,
    queued_at: new Date().toISOString(),
  };




  const { error } = await supabase.rpc("enqueue_email", {
    queue_name: "transactional_emails",
    payload,
  });

  if (error) {
    await supabase.from("email_send_log").insert({
      message_id: messageId,
      template_name: label,
      recipient_email: opts.to,
      status: "failed",
      error_message: `enqueue_email: ${error.message}`.slice(0, 1000),
    });
    throw new Error(`Falha ao enfileirar e-mail: ${error.message}`);
  }

  return { messageId };
}

export function welcomeTemplate(name: string) {
  return {
    subject: "Bem-vindo à VoltiCar! ⚡",
    label: "welcome",
    html: brandedEmail({
      heading: "Sua conta foi criada com sucesso! ⚡",
      greeting: `Olá, ${name}!`,
      intro:
        "Seja bem-vindo ao <strong>VoltiCar</strong> — o hub completo do carro elétrico no Brasil. Sua conta já está ativa e você pode aproveitar tudo agora mesmo:",
      contentHtml: `
        <ul style="margin:0 0 8px;padding-left:20px;color:#334155;font-size:15px;line-height:1.9">
          <li><strong>Garagem inteligente</strong> — cadastre seus veículos, controle gastos e manutenções</li>
          <li><strong>Mapa de recarga</strong> — encontre e avalie eletropostos por todo o país</li>
          <li><strong>Oficinas especializadas</strong> — solicite orçamentos de quem entende de elétricos</li>
          <li><strong>Diagnóstico OBD</strong> — monitore a saúde do seu veículo em tempo real</li>
          <li><strong>Classificados</strong> — compre e venda veículos elétricos com segurança</li>
        </ul>`,
      cta: { label: "Acessar meu painel", url: `${HUB_URL}/meu-painel` },
      footerNote: "Se você não criou esta conta, pode ignorar este e-mail com segurança.",
    }),
  };
}
