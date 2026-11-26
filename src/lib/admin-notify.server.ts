// Server-only helper to send admin alert emails
import { sendMail } from "./email.server";
import { brandedEmail, HUB_URL } from "./email-layout.server";

const ADMIN_EMAIL = process.env.ADMIN_NOTIFY_EMAIL || "contato@volticar.com.br";

type EventKind =
  | "workshop_created"
  | "station_created"
  | "vehicle_created"
  | "review_created"
  | "comment_created"
  | "listing_created"
  | "payment_pending";

const TITLES: Record<EventKind, string> = {
  workshop_created: "Nova oficina/serviço cadastrado",
  station_created: "Novo eletroposto cadastrado",
  vehicle_created: "Novo veículo cadastrado na garagem",
  review_created: "Nova avaliação recebida",
  comment_created: "Novo comentário na comunidade",
  listing_created: "Novo anúncio publicado",
  payment_pending: "Pagamento pendente",
};

export async function notifyAdmin(opts: {
  kind: EventKind;
  title?: string;
  details?: Record<string, string | number | null | undefined>;
}) {
  try {
    const heading = TITLES[opts.kind] || "Notificação VoltiCar";
    const subject = `[VoltiCar Admin] ${heading}${opts.title ? ` — ${opts.title}` : ""}`;
    const html = brandedEmail({
      heading,
      intro: opts.title ? `Registro: <strong>${opts.title}</strong>` : undefined,
      rows: opts.details,
      cta: { label: "Abrir painel admin", url: `${HUB_URL}/admin` },
      footerNote: "Notificação automática do sistema VoltiCar.",
    });
    await sendMail({ to: ADMIN_EMAIL, subject, html, label: "admin_notify" });
  } catch (e) {
    // Never fail caller flow because of admin email
    console.error("notifyAdmin failed:", e);
  }
}

export async function sendPaymentReminder(opts: {
  to: string;
  name?: string;
  workshopName: string;
  resumeUrl: string;
}) {
  try {
    const html = brandedEmail({
      heading: "Conclua o cadastro do seu anúncio",
      greeting: opts.name ? `Olá, ${opts.name}!` : undefined,
      intro: `Recebemos os dados de <strong>${opts.workshopName}</strong>, mas o pagamento ainda não foi confirmado. Para publicar e ficar visível para os clientes, finalize o pagamento abaixo.`,
      cta: { label: "Concluir pagamento", url: opts.resumeUrl },
      footerNote:
        "Seus dados ficam salvos — você pode continuar quando quiser. Em caso de dúvidas, fale com a gente em contato@volticar.com.br.",
    });
    await sendMail({
      to: opts.to,
      subject: "VoltiCar — finalize o cadastro do seu anúncio",
      html,
      label: "payment_reminder",
    });
  } catch (e) {
    console.error("sendPaymentReminder failed:", e);
  }
}

// Envia e-mail ao próprio usuário confirmando que o veículo foi adicionado à garagem.
export async function notifyUserVehicleAdded(opts: {
  userId: number;
  vehicleLabel: string;
  details?: Record<string, string | number | null | undefined>;
}) {
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return;
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: row } = await admin.from("users").select("email, name").eq("id", opts.userId).maybeSingle();
    const email = (row as any)?.email as string | undefined;
    if (!email) return;
    const name = (row as any)?.name as string | undefined;
    const html = brandedEmail({
      heading: "Veículo adicionado à sua garagem",
      greeting: name ? `Olá, ${name}!` : "Olá!",
      intro: `O veículo <strong>${opts.vehicleLabel}</strong> foi adicionado com sucesso à sua garagem VoltiCar.`,
      rows: opts.details,
      cta: { label: "Abrir minha garagem", url: `${HUB_URL}/garagem` },
      footerNote: "Você pode acompanhar recalls, manutenção e valor FIPE deste veículo direto na sua garagem.",
    });
    await sendMail({ to: email, subject: `VoltiCar — ${opts.vehicleLabel} foi adicionado à sua garagem`, html, label: "vehicle_added" });
  } catch (e) {
    console.error("notifyUserVehicleAdded failed:", e);
  }
}
