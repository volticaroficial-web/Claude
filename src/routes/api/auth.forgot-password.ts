import { createFileRoute } from "@tanstack/react-router";

// Password recovery: dispara o e-mail via Supabase Auth (endpoint /auth/v1/recover),
// que chama o webhook /lovable/email/auth/webhook e envia o template RecoveryEmail
// pela infra oficial (Lovable Emails / notify.volticar.com.br).
//
// Não usamos mais nodemailer/SMTP direto porque o runtime do site (Cloudflare
// Workers) bloqueia conexões TCP arbitrárias para servidores SMTP externos.
export const Route = createFileRoute("/api/auth/forgot-password")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as { email?: string };
        const email = (body.email || "").trim().toLowerCase();
        if (!email) {
          return Response.json({ ok: false, error: "E-mail obrigatório" }, { status: 400 });
        }

        const PUBLIC_ORIGIN = "https://hub.volticar.com.br";
        const redirectTo = `${PUBLIC_ORIGIN}/garagem/resetar-senha`;

        const supabaseUrl = process.env.SUPABASE_URL;
        const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!supabaseUrl || !publishable) {
          console.error("[forgot-password] Supabase env vars ausentes");
          // Não vaza detalhes para o cliente
          return Response.json({ ok: true });
        }

        try {
          const r = await fetch(`${supabaseUrl}/auth/v1/recover`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: publishable,
              Authorization: `Bearer ${publishable}`,
            },
            body: JSON.stringify({ email, redirect_to: redirectTo }),
          });

          if (!r.ok) {
            const txt = await r.text().catch(() => "");
            // Loga mas responde sempre 200 para não permitir enumeration
            console.warn("[forgot-password] Auth recover não-2xx", r.status, txt.slice(0, 300));
          }
          return Response.json({ ok: true });
        } catch (e: any) {
          console.error("[forgot-password] erro inesperado:", e?.message || e);
          // Ainda responde ok para não vazar existência de conta
          return Response.json({ ok: true });
        }
      },
    },
  },
});
