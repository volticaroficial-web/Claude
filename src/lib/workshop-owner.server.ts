// Shared helper: validate that the authenticated user owns a given workshop
// (or is an admin). Returns { userId } on success or { error: Response } on failure.
import { getAppUserId, getAuthUserFromRequest } from "@/lib/api-auth.server";

export type OwnerCheck = { userId: number; isAdmin: boolean } | { error: Response };

export async function requireWorkshopOwner(request: Request, workshopId: number): Promise<OwnerCheck> {
  const authUser = await getAuthUserFromRequest(request);
  if (!authUser) return { error: Response.json({ error: "Não autenticado" }, { status: 401 }) };

  const userId = await getAppUserId(request);
  if (!userId) return { error: Response.json({ error: "Usuário não encontrado" }, { status: 401 }) };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: roles } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", authUser.id);
  const isAdmin = (roles ?? []).some((r: any) => r.role === "admin");
  if (isAdmin) return { userId, isAdmin: true };

  const { data: w } = await supabaseAdmin
    .from("workshops")
    .select("owner_user_id")
    .eq("id", workshopId)
    .maybeSingle();
  if (!w || (w as any).owner_user_id !== userId) {
    return { error: Response.json({ error: "Sem permissão" }, { status: 403 }) };
  }
  return { userId, isAdmin: false };
}
