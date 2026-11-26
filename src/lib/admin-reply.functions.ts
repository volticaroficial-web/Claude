// Server function admin-only: envia resposta de suporte para um usuário.
// Insere uma linha em user_notifications type="admin_reply" — o trigger
// existente dispara push + e-mail branded automaticamente.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const sendAdminReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => {
    const o = d as { userId?: string; subject?: string; message?: string; link?: string };
    if (!o?.userId || !o?.subject || !o?.message) throw new Error("userId, subject e message são obrigatórios");
    return {
      userId: String(o.userId),
      subject: String(o.subject).slice(0, 200),
      message: String(o.message).slice(0, 4000),
      link: o.link ? String(o.link) : "/meu-painel",
    };
  })
  .handler(async ({ data, context }) => {
    // Verifica se o chamador é admin
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" as any });
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("user_notifications").insert({
      user_id: data.userId,
      actor_id: context.userId,
      type: "admin_reply",
      title: `📩 ${data.subject}`,
      body: data.message,
      link: data.link,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });