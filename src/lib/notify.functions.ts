import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Kind = "vehicle" | "service" | "station" | "workshop" | "listing";

const KIND_META: Record<
  Kind,
  { title: string; subject: string; intro: string; next: string[]; ctaLabel: string; ctaPath: string }
> = {
  vehicle: {
    title: "Veículo adicionado à sua garagem",
    subject: "Veículo cadastrado com sucesso ⚡",
    intro:
      "Seu veículo foi registrado na sua <strong>Garagem VoltiCar</strong>. A partir de agora você acompanha tudo dele em um só lugar.",
    next: [
      "Registre gastos e manutenções para ter o histórico completo",
      "Conecte um adaptador OBD e monitore a saúde do veículo em tempo real",
      "Gere o Passaporte do Veículo para valorizar uma futura venda",
    ],
    ctaLabel: "Abrir minha garagem",
    ctaPath: "/garagem",
  },
  service: {
    title: "Serviço cadastrado",
    subject: "Serviço cadastrado com sucesso ⚡",
    intro:
      "Seu serviço foi registrado no <strong>VoltiCar</strong> e já faz parte do seu histórico.",
    next: [
      "Acompanhe seus registros e orçamentos pelo painel",
      "Mantenha o histórico atualizado para valorizar seu veículo",
    ],
    ctaLabel: "Acessar meu painel",
    ctaPath: "/meu-painel",
  },
  station: {
    title: "Eletroposto recebido — em análise",
    subject: "Eletroposto recebido — aguardando aprovação ⚡",
    intro:
      "Recebemos seu cadastro de eletroposto no <strong>VoltiCar</strong>. Ele passará por uma <strong>revisão da nossa equipe</strong> antes de aparecer no Mapa de Recarga público — isso garante a qualidade das informações para toda a comunidade.",
    next: [
      "Nossa equipe revisa dados como conectores, potência, endereço e coordenadas",
      "Se faltar coordenada GPS, geocodificamos o endereço automaticamente",
      "Você recebe outro e-mail assim que o eletroposto for aprovado e publicado no mapa",
    ],
    ctaLabel: "Ver mapa de recarga",
    ctaPath: "/mapa-recarga",
  },
  workshop: {
    title: "Oficina cadastrada",
    subject: "Oficina cadastrada com sucesso ⚡",
    intro:
      "Sua oficina foi registrada no <strong>VoltiCar</strong>. Assim que aprovada, ela ficará visível para milhares de motoristas de veículos elétricos.",
    next: [
      "Complete o perfil com fotos, serviços e horários de atendimento",
      "Responda rápido aos orçamentos para conquistar clientes",
      "Acompanhe visitas e contatos pelo painel",
    ],
    ctaLabel: "Acessar meu painel",
    ctaPath: "/meu-painel",
  },
  listing: {
    title: "Anúncio publicado",
    subject: "Anúncio publicado com sucesso ⚡",
    intro:
      "Seu anúncio foi publicado nos <strong>Classificados VoltiCar</strong> e já está visível para compradores interessados.",
    next: [
      "Responda às mensagens de interessados pela área de Mensagens",
      "Mantenha fotos e preço atualizados para vender mais rápido",
    ],
    ctaLabel: "Ver meus anúncios",
    ctaPath: "/meu-painel",
  },
};

export const sendEntityCreatedEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: Kind; title?: string; details?: Record<string, string | number | null | undefined> }) => d)
  .handler(async ({ data, context }) => {
    const { data: userData } = await context.supabase.auth.getUser();
    const email = userData.user?.email;
    if (!email) throw new Error("Sem e-mail");
    const name = userData.user?.user_metadata?.name || email.split("@")[0];
    const meta = KIND_META[data.kind] || KIND_META.service;

    const { brandedEmail, HUB_URL } = await import("./email-layout.server");
    const html = brandedEmail({
      heading: meta.title,
      greeting: `Olá, ${name}!`,
      intro: data.title
        ? `${meta.intro}<br/><br/>Registro: <strong>${data.title}</strong>`
        : meta.intro,
      rows: data.details,
      contentHtml: `
        <p style="margin:0 0 8px;font-size:14px;font-weight:700;color:#0F1621">Próximos passos:</p>
        <ul style="margin:0 0 8px;padding-left:20px;color:#334155;font-size:14px;line-height:1.9">
          ${meta.next.map((n) => `<li>${n}</li>`).join("")}
        </ul>`,
      cta: { label: meta.ctaLabel, url: `${HUB_URL}${meta.ctaPath}` },
      footerNote:
        "Você recebeu este e-mail porque realizou um cadastro na VoltiCar. Em caso de dúvidas, fale com a gente em contato@volticar.com.br.",
    });

    const { sendMail } = await import("./email.server");
    await sendMail({ to: email, subject: `VoltiCar — ${meta.subject}`, html, label: `${data.kind}_created` });
    return { ok: true, sentTo: email };
  });
