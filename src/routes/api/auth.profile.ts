import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/auth/profile")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const u = await getAuthUserFromRequest(request);
        if (!u) return Response.json({ error: "Não autenticado" }, { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin.from("users")
          .select("id, name, email, phone, email_verified")
          .eq("auth_user_id", u.id).maybeSingle();
        return Response.json(data ?? { name: u.email?.split("@")[0], email: u.email });
      },
      PATCH: async ({ request }) => {
        const { getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const u = await getAuthUserFromRequest(request);
        if (!u) return Response.json({ error: "Não autenticado" }, { status: 401 });
        const body = (await request.json().catch(() => ({}))) as { name?: string; phone?: string; currentPassword?: string; newPassword?: string };
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Update profile fields
        const update: Record<string, any> = {};
        if (typeof body.name === "string") update.name = body.name;
        if (typeof body.phone === "string") update.phone = body.phone;
        if (Object.keys(update).length > 0) {
          await supabaseAdmin.from("users").update(update as any).eq("auth_user_id", u.id);
        }

        // Change password — verify current password by re-signing in
        if (body.newPassword) {
          if (body.newPassword.length < 8) return Response.json({ error: "Senha mínima de 8 caracteres" }, { status: 400 });
          if (!body.currentPassword) return Response.json({ error: "Senha atual obrigatória" }, { status: 400 });
          const { createClient } = await import("@supabase/supabase-js");
          const verifier = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
          const { error: signErr } = await verifier.auth.signInWithPassword({ email: u.email!, password: body.currentPassword });
          if (signErr) return Response.json({ error: "Senha atual incorreta" }, { status: 400 });
          const { error: pwErr } = await (supabaseAdmin.auth as any).admin.updateUserById(u.id, { password: body.newPassword });
          if (pwErr) return Response.json({ error: pwErr.message }, { status: 500 });
        }
        return Response.json({ ok: true });
      },
    },
  },
});
