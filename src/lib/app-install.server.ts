import { getRequestHeader } from "@tanstack/react-start/server";

/** Garante que quem chamou é administrador; lança 401/403 caso contrário. */
export async function requireAdminFromRequest(): Promise<string> {
  const auth = getRequestHeader("authorization") || "";
  const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7) : "";
  if (!token) throw new Error("Não autenticado");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) throw new Error("Não autenticado");

  const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
    _user_id: data.user.id,
    _role: "admin",
  });
  if (!isAdmin) throw new Error("Acesso restrito");
  return data.user.id;
}
