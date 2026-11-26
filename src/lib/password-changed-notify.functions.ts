// Server function chamada pelo cliente após redefinir/alterar a senha
// com sucesso. Envia e-mail de aviso de segurança.
import { createServerFn } from "@tanstack/react-start";

export const notifyPasswordChanged = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = d as { email?: string };
    const email = String(o?.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) throw new Error("email inválido");
    return { email };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: u } = await supabaseAdmin
      .from("users").select("name").ilike("email", data.email).maybeSingle();
    const { sendPasswordChangedEmail } = await import("@/lib/branded-notifications.server");
    await sendPasswordChangedEmail({ to: data.email, name: u?.name ?? null });
    return { ok: true };
  });