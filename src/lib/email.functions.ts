import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const sendWelcomeEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { name?: string }) => d)
  .handler(async ({ data, context }) => {
    const { sendMail, welcomeTemplate } = await import("./email.server");
    const { data: userData } = await context.supabase.auth.getUser();
    const email = userData.user?.email;
    if (!email) throw new Error("Sem e-mail");
    const name = data.name || userData.user?.user_metadata?.name || email.split("@")[0];
    const tpl = welcomeTemplate(name);
    await sendMail({ to: email, ...tpl });
    return { ok: true };
  });

export const testSmtp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: userData } = await context.supabase.auth.getUser();
    const email = userData.user?.email;
    if (!email) throw new Error("Sem e-mail");
    const { sendMail, welcomeTemplate } = await import("./email.server");
    const tpl = welcomeTemplate(email.split("@")[0]);
    await sendMail({ to: email, ...tpl });
    return { ok: true, sentTo: email };
  });
