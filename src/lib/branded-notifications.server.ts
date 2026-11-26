// Server-only: envia e-mails transacionais VoltiCar com layout branded
// para os fluxos do bloco vermelho (mensagens, avaliações, oficina).
// Sempre best-effort — nunca deve derrubar o fluxo principal do chamador.

import { sendMail } from "./email.server";
import { brandedEmail, HUB_URL } from "./email-layout.server";

function safe<T>(p: Promise<T>): Promise<T | null> {
  return p.catch((e) => {
    console.error("[branded-notify] falhou:", e);
    return null;
  });
}

function stars(n: number) {
  const full = Math.max(0, Math.min(5, Math.round(n)));
  return "★".repeat(full) + "☆".repeat(5 - full);
}

// ── Avaliação recebida (OFICINA) ──────────────────────────────────
export function sendWorkshopReviewEmail(opts: {
  to: string;
  ownerName?: string | null;
  workshopName: string;
  workshopSlug?: string | null;
  rating: number;
  comment?: string | null;
  authorName?: string | null;
}) {
  const html = brandedEmail({
    heading: `Nova avaliação ${stars(opts.rating)} para ${opts.workshopName}`,
    greeting: opts.ownerName ? `Olá, ${opts.ownerName}!` : undefined,
    intro:
      "Você recebeu uma nova avaliação de cliente. Responder rápido gera confiança e melhora sua presença nos resultados.",
    rows: {
      Oficina: opts.workshopName,
      Nota: `${opts.rating} de 5 ${stars(opts.rating)}`,
      Cliente: opts.authorName || "Anônimo",
    },
    contentHtml: opts.comment
      ? `<p style="margin:0 0 8px;font-size:14px;font-weight:700;color:#0F1621">Comentário:</p>
         <blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #00A94F;background:#F8FAFC;border-radius:6px;color:#0F1621;font-size:14px;line-height:1.6;white-space:pre-wrap">${escapeHtml(opts.comment)}</blockquote>`
      : "",
    cta: {
      label: "Responder avaliação",
      url: opts.workshopSlug ? `${HUB_URL}/oficina/${opts.workshopSlug}` : `${HUB_URL}/meu-painel`,
    },
    footerNote:
      "Dica: responder às avaliações — inclusive as ruins — aumenta sua taxa de conversão em até 40%.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — Nova avaliação em ${opts.workshopName}`, html, label: "workshop_review_received" }));
}

// ── Avaliação recebida (ELETROPOSTO) ──────────────────────────────
export function sendStationReviewEmail(opts: {
  to: string;
  ownerName?: string | null;
  stationName: string;
  rating: number;
  comment?: string | null;
  hasDefect?: boolean;
  defectType?: string | null;
}) {
  const html = brandedEmail({
    heading: `Seu eletroposto recebeu uma avaliação ${stars(opts.rating)}`,
    greeting: opts.ownerName ? `Olá, ${opts.ownerName}!` : undefined,
    intro:
      `Um motorista avaliou <strong>${escapeHtml(opts.stationName)}</strong> no mapa de recarga VoltiCar.`,
    rows: {
      Eletroposto: opts.stationName,
      Nota: `${opts.rating} de 5 ${stars(opts.rating)}`,
      "Reportou defeito?": opts.hasDefect ? `Sim${opts.defectType ? ` — ${opts.defectType}` : ""}` : "Não",
    },
    contentHtml: opts.comment
      ? `<p style="margin:0 0 8px;font-size:14px;font-weight:700;color:#0F1621">Comentário:</p>
         <blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #00A94F;background:#F8FAFC;border-radius:6px;color:#0F1621;font-size:14px;line-height:1.6;white-space:pre-wrap">${escapeHtml(opts.comment)}</blockquote>`
      : "",
    cta: { label: "Ver no mapa de recarga", url: `${HUB_URL}/mapa-recarga` },
    footerNote:
      opts.hasDefect
        ? "⚠️ Este usuário reportou um defeito no ponto. Verifique e atualize as informações se necessário."
        : "Mantenha as informações do seu ponto sempre atualizadas para receber mais visitas.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — Nova avaliação no eletroposto ${opts.stationName}`, html, label: "station_review_received" }));
}

// ── Novo agendamento (para o dono da oficina) ─────────────────────
export function sendAppointmentToOwnerEmail(opts: {
  to: string;
  ownerName?: string | null;
  workshopName: string;
  clientName: string;
  clientPhone: string;
  vehicleInfo?: string | null;
  serviceType?: string | null;
  scheduledAt: string;
  notes?: string | null;
}) {
  const when = new Date(opts.scheduledAt).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" });
  const html = brandedEmail({
    heading: `Novo agendamento em ${opts.workshopName}`,
    greeting: opts.ownerName ? `Olá, ${opts.ownerName}!` : undefined,
    intro:
      "Um cliente acabou de agendar um atendimento. Confirme os detalhes o quanto antes para garantir a reserva.",
    rows: {
      Data: when,
      Cliente: opts.clientName,
      Telefone: opts.clientPhone,
      Veículo: opts.vehicleInfo || undefined,
      Serviço: opts.serviceType || undefined,
      Observações: opts.notes || undefined,
    },
    cta: { label: "Abrir no painel", url: `${HUB_URL}/painel` },
    footerNote: "Confirme ou reagende diretamente no seu painel de oficina.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — Novo agendamento (${when})`, html, label: "appointment_created" }));
}

// ── Status do agendamento alterado (para o dono; cliente é notificado por WhatsApp) ──
export function sendAppointmentStatusEmail(opts: {
  to: string;
  ownerName?: string | null;
  workshopName: string;
  clientName: string;
  scheduledAt?: string | null;
  status: string;
}) {
  const when = opts.scheduledAt ? new Date(opts.scheduledAt).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" }) : "—";
  const labels: Record<string, string> = {
    confirmado: "Agendamento confirmado",
    cancelado: "Agendamento cancelado",
    concluido: "Agendamento concluído",
    reagendado: "Agendamento reagendado",
  };
  const heading = labels[opts.status] || `Agendamento — ${opts.status}`;
  const html = brandedEmail({
    heading,
    greeting: opts.ownerName ? `Olá, ${opts.ownerName}!` : undefined,
    intro: `Atualização de agendamento em <strong>${escapeHtml(opts.workshopName)}</strong>.`,
    rows: { Cliente: opts.clientName, Data: when, Status: opts.status },
    cta: { label: "Ver agendamentos", url: `${HUB_URL}/painel` },
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — ${heading}`, html, label: `appointment_${opts.status}` }));
}

// ── Aprovação / reprovação da oficina ─────────────────────────────
export function sendWorkshopApprovalEmail(opts: {
  to: string;
  ownerName?: string | null;
  workshopName: string;
  workshopSlug?: string | null;
  approved: boolean;
  reason?: string | null;
}) {
  if (opts.approved) {
    const html = brandedEmail({
      heading: "🎉 Seu anúncio foi aprovado!",
      greeting: opts.ownerName ? `Olá, ${opts.ownerName}!` : undefined,
      intro:
        `<strong>${escapeHtml(opts.workshopName)}</strong> foi aprovado pela nossa equipe e já está visível para milhares de motoristas de veículos elétricos na VoltiCar.`,
      contentHtml: `
        <p style="margin:0 0 8px;font-size:14px;font-weight:700;color:#0F1621">Próximos passos:</p>
        <ul style="margin:0 0 8px;padding-left:20px;color:#334155;font-size:14px;line-height:1.9">
          <li>Complete seu perfil com fotos, serviços e horários</li>
          <li>Responda rápido aos orçamentos — clientes valorizam agilidade</li>
          <li>Acompanhe visitas e contatos pelo painel</li>
        </ul>`,
      cta: { label: "Ver meu anúncio", url: opts.workshopSlug ? `${HUB_URL}/oficina/${opts.workshopSlug}` : `${HUB_URL}/meu-painel` },
    });
    return safe(sendMail({ to: opts.to, subject: `VoltiCar — ${opts.workshopName} aprovado ⚡`, html, label: "workshop_approved" }));
  }
  const html = brandedEmail({
    heading: "Seu anúncio precisa de ajustes",
    greeting: opts.ownerName ? `Olá, ${opts.ownerName}!` : undefined,
    intro:
      `Analisamos <strong>${escapeHtml(opts.workshopName)}</strong> e ele ainda não pode ser publicado. Ajuste os pontos abaixo e reenvie — retomamos a análise assim que possível.`,
    rows: { Motivo: opts.reason || "Não especificado" },
    cta: { label: "Editar meu anúncio", url: `${HUB_URL}/meu-painel` },
    footerNote: "Em caso de dúvidas, responda este e-mail ou fale com a gente em contato@volticar.com.br.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — Ajustes necessários em ${opts.workshopName}`, html, label: "workshop_rejected" }));
}

// ── Mensagem no classificado (VENDEDOR recebe) ────────────────────
export function sendListingMessageEmail(opts: {
  to: string;
  vendorName?: string | null;
  senderName: string;
  senderEmail?: string | null;
  listingTitle: string;
  listingId: number | string;
  content: string;
  isFirst?: boolean;
}) {
  const html = brandedEmail({
    heading: opts.isFirst
      ? `Nova conversa no seu anúncio`
      : `Nova mensagem no seu anúncio`,
    greeting: opts.vendorName ? `Olá, ${opts.vendorName}!` : undefined,
    intro:
      `${escapeHtml(opts.senderName)} enviou uma mensagem sobre <strong>${escapeHtml(opts.listingTitle)}</strong>. Responder rápido aumenta muito a chance de venda.`,
    rows: {
      Anúncio: opts.listingTitle,
      De: opts.senderEmail ? `${opts.senderName} <${opts.senderEmail}>` : opts.senderName,
    },
    contentHtml: `
      <p style="margin:0 0 8px;font-size:14px;font-weight:700;color:#0F1621">Mensagem:</p>
      <blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #00A94F;background:#F8FAFC;border-radius:6px;color:#0F1621;font-size:14px;line-height:1.6;white-space:pre-wrap">${escapeHtml(opts.content)}</blockquote>`,
    cta: { label: "Responder na VoltiCar", url: `${HUB_URL}/mensagens` },
    footerNote: "Responda pelo painel de mensagens da VoltiCar — o comprador é notificado na hora.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — Nova mensagem: ${opts.listingTitle}`, html, label: "listing_message_received" }));
}

// ── Resposta do vendedor (COMPRADOR recebe) ───────────────────────
export function sendListingReplyEmail(opts: {
  to: string;
  buyerName?: string | null;
  vendorName: string;
  listingTitle: string;
  reply: string;
}) {
  const html = brandedEmail({
    heading: `O vendedor respondeu sua mensagem`,
    greeting: opts.buyerName ? `Olá, ${opts.buyerName}!` : undefined,
    intro:
      `<strong>${escapeHtml(opts.vendorName)}</strong> respondeu sua mensagem sobre <strong>${escapeHtml(opts.listingTitle)}</strong>.`,
    contentHtml: `
      <p style="margin:0 0 8px;font-size:14px;font-weight:700;color:#0F1621">Resposta:</p>
      <blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #00A94F;background:#F8FAFC;border-radius:6px;color:#0F1621;font-size:14px;line-height:1.6;white-space:pre-wrap">${escapeHtml(opts.reply)}</blockquote>`,
    cta: { label: "Continuar conversa", url: `${HUB_URL}/mensagens` },
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — ${opts.vendorName} respondeu sobre ${opts.listingTitle}`, html, label: "listing_reply_received" }));
}

// ── Agradecimento de doação (para o doador) ──────────────────────
export function sendDonationThanksEmail(opts: {
  to: string;
  donorName?: string | null;
  amount: number;
  paymentId?: string | null;
}) {
  const amountBRL = opts.amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const html = brandedEmail({
    heading: "💚 Obrigado pelo seu apoio!",
    greeting: opts.donorName ? `Olá, ${opts.donorName}!` : undefined,
    intro:
      "Sua contribuição acabou de chegar e vai direto para manter <strong>a VoltiCar</strong> no ar — mapa de recarga, garagem inteligente, oficinas verificadas e todo o ecossistema aberto do carro elétrico brasileiro.",
    rows: {
      Valor: amountBRL,
      "Comprovante": opts.paymentId || "—",
      Data: new Date().toLocaleDateString("pt-BR"),
    },
    contentHtml: `
      <p style="margin:0 0 8px;font-size:14px;color:#334155;line-height:1.7">
        A cada apoio, mais motoristas descobrem eletropostos, mais oficinas ganham visibilidade
        e mais dados abertos sobre elétricos ficam disponíveis para toda a comunidade.
      </p>`,
    cta: { label: "Ver a VoltiCar", url: HUB_URL },
    footerNote: "Este e-mail serve como recibo. Guarde-o se precisar comprovar o apoio.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — Recebemos seu apoio de ${amountBRL} 💚`, html, label: "donation_thanks" }));
}

// ── Onboarding D+3 (dicas) ────────────────────────────────────────
export function sendOnboardingD3Email(opts: { to: string; name?: string | null }) {
  const html = brandedEmail({
    heading: "Aproveitando ao máximo a VoltiCar ⚡",
    greeting: opts.name ? `Olá, ${opts.name}!` : undefined,
    intro:
      "Já se passaram alguns dias desde que você criou sua conta. Estas são as ferramentas que os motoristas mais amam por aqui:",
    contentHtml: `
      <ul style="margin:0 0 8px;padding-left:20px;color:#334155;font-size:15px;line-height:1.9">
        <li><strong>Cadastre seu veículo</strong> — controle km, gastos, manutenções e recalls automáticos</li>
        <li><strong>Mapa de recarga</strong> — filtre por conector, potência e disponibilidade em tempo real</li>
        <li><strong>Peça um orçamento</strong> — oficinas especializadas em elétricos respondem em horas</li>
        <li><strong>Passaporte digital do veículo</strong> — histórico completo para revenda</li>
      </ul>`,
    cta: { label: "Acessar meu painel", url: `${HUB_URL}/meu-painel` },
    footerNote: "Alguma dúvida? Basta responder este e-mail — a gente lê tudo.",
  });
  return safe(sendMail({ to: opts.to, subject: "VoltiCar — 4 formas de aproveitar sua conta", html, label: "onboarding_d3" }));
}

// ── Onboarding D+7 (comunidade) ───────────────────────────────────
export function sendOnboardingD7Email(opts: { to: string; name?: string | null }) {
  const html = brandedEmail({
    heading: "Conecte-se à comunidade elétrica brasileira 🌱",
    greeting: opts.name ? `Olá, ${opts.name}!` : undefined,
    intro:
      "Uma semana na VoltiCar! Que tal ir além do seu carro e participar do maior encontro digital de motoristas de EV do Brasil?",
    contentHtml: `
      <ul style="margin:0 0 8px;padding-left:20px;color:#334155;font-size:15px;line-height:1.9">
        <li><strong>Fórum</strong> — tire dúvidas, compartilhe experiências e ajude quem está começando</li>
        <li><strong>Classificados</strong> — o marketplace especializado em elétricos e híbridos plug-in</li>
        <li><strong>Avalie eletropostos</strong> — sua nota ajuda outros motoristas a evitar surpresas</li>
        <li><strong>OBD VoltiCar</strong> — diagnóstico técnico profissional direto do seu veículo</li>
      </ul>`,
    cta: { label: "Ir para a comunidade", url: `${HUB_URL}/comunidade` },
    footerNote: "Obrigado por acreditar no movimento da mobilidade elétrica no Brasil. 💚",
  });
  return safe(sendMail({ to: opts.to, subject: "VoltiCar — Participe da comunidade EV", html, label: "onboarding_d7" }));
}


function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ── Boas-vindas D+0 (imediato após cadastro) ─────────────────────
export function sendWelcomeEmail(opts: { to: string; name?: string | null }) {
  const html = brandedEmail({
    heading: "Bem-vindo à VoltiCar ⚡",
    greeting: opts.name ? `Olá, ${opts.name}!` : undefined,
    intro:
      "Sua conta foi criada com sucesso. A VoltiCar é o ecossistema completo do motorista elétrico brasileiro: garagem inteligente, mapa de recarga, oficinas verificadas e diagnóstico OBD profissional.",
    contentHtml: `
      <ul style="margin:0 0 8px;padding-left:20px;color:#334155;font-size:15px;line-height:1.9">
        <li><strong>Cadastre seu veículo</strong> e ative recall automático, manutenção e passaporte digital</li>
        <li><strong>Encontre eletropostos</strong> filtrando por conector, potência e disponibilidade</li>
        <li><strong>Peça orçamentos</strong> para oficinas especializadas em elétricos</li>
      </ul>`,
    cta: { label: "Começar agora", url: `${HUB_URL}/meu-painel` },
    footerNote: "Qualquer dúvida, responda este e-mail — a gente lê tudo.",
  });
  return safe(sendMail({ to: opts.to, subject: "VoltiCar — Bem-vindo ⚡", html, label: "welcome_d0" }));
}

// ── Senha alterada (aviso de segurança) ──────────────────────────
export function sendPasswordChangedEmail(opts: { to: string; name?: string | null }) {
  const when = new Date().toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" });
  const html = brandedEmail({
    heading: "Sua senha foi alterada 🔒",
    greeting: opts.name ? `Olá, ${opts.name}!` : undefined,
    intro:
      "Este é um aviso de segurança: a senha da sua conta VoltiCar acabou de ser alterada.",
    rows: { Quando: when, Conta: opts.to },
    contentHtml: `<p style="margin:0 0 8px;font-size:14px;color:#334155;line-height:1.7"><strong>Foi você?</strong> Nada a fazer — continue usando a VoltiCar normalmente.<br/><strong>Não reconhece esta alteração?</strong> Redefina sua senha imediatamente e entre em contato com o suporte.</p>`,
    cta: { label: "Redefinir senha agora", url: `${HUB_URL}/entrar` },
    footerNote: "Nunca compartilhe sua senha. A equipe VoltiCar nunca vai pedir sua senha por e-mail ou telefone.",
  });
  return safe(sendMail({ to: opts.to, subject: "VoltiCar — Senha alterada", html, label: "password_changed" }));
}

// ── Pagamento recusado ───────────────────────────────────────────
export function sendPaymentRejectedEmail(opts: {
  to: string; name?: string | null; description: string; amount: number; reason?: string | null; resumeUrl?: string;
}) {
  const amountBRL = opts.amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const html = brandedEmail({
    heading: "Pagamento não aprovado",
    greeting: opts.name ? `Olá, ${opts.name}!` : undefined,
    intro: `Seu pagamento de <strong>${amountBRL}</strong> para <strong>${escapeHtml(opts.description)}</strong> não foi aprovado pela operadora.`,
    rows: { Item: opts.description, Valor: amountBRL, Motivo: opts.reason || "Recusado pela operadora" },
    contentHtml: `<p style="margin:0 0 8px;font-size:14px;color:#334155;line-height:1.7">Verifique com seu banco/cartão e tente novamente. Se preferir, use outro meio de pagamento (Pix, boleto ou outro cartão).</p>`,
    cta: { label: "Tentar novamente", url: opts.resumeUrl || `${HUB_URL}/meu-painel` },
    footerNote: "Precisa de ajuda? Responda este e-mail e a gente resolve.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — Pagamento recusado (${amountBRL})`, html, label: "payment_rejected" }));
}

// ── Pagamento estornado / reembolsado ────────────────────────────
export function sendPaymentRefundedEmail(opts: {
  to: string; name?: string | null; description: string; amount: number; paymentId?: string | null;
}) {
  const amountBRL = opts.amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const html = brandedEmail({
    heading: "Pagamento estornado",
    greeting: opts.name ? `Olá, ${opts.name}!` : undefined,
    intro: `Seu pagamento de <strong>${amountBRL}</strong> referente a <strong>${escapeHtml(opts.description)}</strong> foi estornado. O valor volta para sua forma de pagamento original conforme o prazo da operadora.`,
    rows: { Item: opts.description, Valor: amountBRL, Comprovante: opts.paymentId || "—", Data: new Date().toLocaleDateString("pt-BR") },
    cta: { label: "Ver meus pagamentos", url: `${HUB_URL}/meu-painel` },
    footerNote: "Se o valor não voltar em 30 dias, fale com a gente respondendo este e-mail.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — Pagamento estornado (${amountBRL})`, html, label: "payment_refunded" }));
}

// ── Renovação de anúncio de oficina (7 dias antes) ──────────────
export function sendWorkshopExpiringEmail(opts: {
  to: string; ownerName?: string | null; workshopName: string; expiresAt: string;
}) {
  const when = new Date(opts.expiresAt).toLocaleDateString("pt-BR");
  const html = brandedEmail({
    heading: "Seu anúncio expira em 7 dias",
    greeting: opts.ownerName ? `Olá, ${opts.ownerName}!` : undefined,
    intro: `A assinatura de <strong>${escapeHtml(opts.workshopName)}</strong> na VoltiCar vence em <strong>${when}</strong>. Renove antes para não perder visibilidade nem os contatos que estão chegando.`,
    rows: { Oficina: opts.workshopName, "Vence em": when },
    cta: { label: "Renovar agora", url: `${HUB_URL}/meu-painel` },
    footerNote: "Anúncios expirados saem dos resultados de busca até a renovação.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — ${opts.workshopName} vence em 7 dias`, html, label: "workshop_expiring_7d" }));
}

// ── Anúncio expirado ─────────────────────────────────────────────
export function sendWorkshopExpiredEmail(opts: {
  to: string; ownerName?: string | null; workshopName: string;
}) {
  const html = brandedEmail({
    heading: "Seu anúncio expirou",
    greeting: opts.ownerName ? `Olá, ${opts.ownerName}!` : undefined,
    intro: `A assinatura de <strong>${escapeHtml(opts.workshopName)}</strong> venceu e o anúncio saiu dos resultados de busca da VoltiCar. Renove em minutos para voltar a receber clientes.`,
    rows: { Oficina: opts.workshopName, Status: "Expirado" },
    cta: { label: "Reativar meu anúncio", url: `${HUB_URL}/meu-painel` },
    footerNote: "Seus dados e avaliações continuam salvos — nada é perdido.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — ${opts.workshopName} expirou`, html, label: "workshop_expired" }));
}

// ── Alguém favoritou sua oficina ─────────────────────────────────
export function sendWorkshopFavoritedEmail(opts: {
  to: string; ownerName?: string | null; workshopName: string; workshopSlug?: string | null; totalFavorites?: number;
}) {
  const html = brandedEmail({
    heading: "Sua oficina foi favoritada ⭐",
    greeting: opts.ownerName ? `Olá, ${opts.ownerName}!` : undefined,
    intro: `Um motorista acabou de favoritar <strong>${escapeHtml(opts.workshopName)}</strong> na VoltiCar. Isso mostra que seu perfil está gerando interesse real.`,
    rows: opts.totalFavorites ? { Oficina: opts.workshopName, "Total de favoritos": String(opts.totalFavorites) } : { Oficina: opts.workshopName },
    cta: { label: "Ver meu perfil público", url: opts.workshopSlug ? `${HUB_URL}/oficina/${opts.workshopSlug}` : `${HUB_URL}/meu-painel` },
    footerNote: "Complete seu perfil com fotos e horários para aumentar ainda mais o interesse.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — ${opts.workshopName} foi favoritada`, html, label: "workshop_favorited" }));
}

// ── OBD: SOH crítico detectado ───────────────────────────────────
export function sendObdSohCriticalEmail(opts: {
  to: string; name?: string | null; vehicleLabel: string; sohPercent: number; vehicleId?: number | string;
}) {
  const html = brandedEmail({
    heading: "⚠️ SOH da bateria em nível crítico",
    greeting: opts.name ? `Olá, ${opts.name}!` : undefined,
    intro: `A leitura mais recente do OBD indicou <strong>State of Health de ${opts.sohPercent.toFixed(1)}%</strong> na bateria de <strong>${escapeHtml(opts.vehicleLabel)}</strong>. Valores abaixo de 80% pedem investigação profissional.`,
    rows: { Veículo: opts.vehicleLabel, SOH: `${opts.sohPercent.toFixed(1)}%`, Recomendação: "Avaliação em oficina especializada" },
    contentHtml: `<p style="margin:0 0 8px;font-size:14px;color:#334155;line-height:1.7">A VoltiCar recomenda:<br/>• Realizar leitura completa em pré-inspeção<br/>• Consultar oficina especializada em EV<br/>• Verificar cobertura da garantia da bateria com a montadora</p>`,
    cta: { label: "Ver diagnóstico OBD", url: opts.vehicleId ? `${HUB_URL}/garagem/veiculo/${opts.vehicleId}/obd` : `${HUB_URL}/garagem` },
    footerNote: "Este alerta é técnico e informativo — não substitui laudo oficial de oficina credenciada.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — SOH crítico em ${opts.vehicleLabel}`, html, label: "obd_soh_critical" }));
}

// ── Aniversário do veículo (data de cadastro na garagem) ─────────
export function sendVehicleAnniversaryEmail(opts: {
  to: string; name?: string | null; vehicleLabel: string; years: number; vehicleId?: number | string;
}) {
  const html = brandedEmail({
    heading: `Feliz ${opts.years}º aniversário do seu ${escapeHtml(opts.vehicleLabel)} 🎉`,
    greeting: opts.name ? `Olá, ${opts.name}!` : undefined,
    intro: `Hoje faz <strong>${opts.years} ano${opts.years === 1 ? "" : "s"}</strong> que <strong>${escapeHtml(opts.vehicleLabel)}</strong> está na sua garagem VoltiCar. É um bom momento para revisar histórico, agendar revisão anual e conferir recalls pendentes.`,
    contentHtml: `
      <ul style="margin:0 0 8px;padding-left:20px;color:#334155;font-size:15px;line-height:1.9">
        <li><strong>Revisão anual</strong> — importante para manter garantia da bateria</li>
        <li><strong>Recalls</strong> — checamos automaticamente, mas revise agora</li>
        <li><strong>Passaporte digital</strong> — compartilhe com quem for revender</li>
      </ul>`,
    cta: { label: "Abrir garagem", url: opts.vehicleId ? `${HUB_URL}/garagem/veiculo/${opts.vehicleId}` : `${HUB_URL}/garagem` },
    footerNote: "Continue registrando quilometragem e manutenções — o passaporte digital valoriza a revenda.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — ${opts.years}º aniversário de ${opts.vehicleLabel} 🎉`, html, label: "vehicle_anniversary" }));
}

// ── Resposta do admin/suporte ────────────────────────────────────
export function sendAdminReplyEmail(opts: {
  to: string; name?: string | null; subject: string; message: string;
}) {
  const html = brandedEmail({
    heading: "Resposta do suporte VoltiCar",
    greeting: opts.name ? `Olá, ${opts.name}!` : undefined,
    intro: `Sobre: <strong>${escapeHtml(opts.subject)}</strong>`,
    contentHtml: `<blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #00A94F;background:#F8FAFC;border-radius:6px;color:#0F1621;font-size:14px;line-height:1.6;white-space:pre-wrap">${escapeHtml(opts.message)}</blockquote>`,
    cta: { label: "Abrir VoltiCar", url: `${HUB_URL}/meu-painel` },
    footerNote: "Responda este e-mail para continuar a conversa com o suporte.",
  });
  return safe(sendMail({ to: opts.to, subject: `VoltiCar — ${opts.subject}`, html, label: "admin_reply" }));
}
