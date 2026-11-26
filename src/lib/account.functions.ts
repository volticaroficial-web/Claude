import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Exclusão definitiva da conta do próprio usuário (App Store 5.1.1(v)).
 * Remove dados pessoais vinculados e o registro de autenticação.
 */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const authId = context.userId;

    // ID interno (inteiro) na tabela de usuários da aplicação
    const { data: appUser } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("auth_user_id", authId)
      .maybeSingle();
    const appUserId = (appUser as any)?.id ?? null;

    // Tabelas com user_id = uuid do Auth
    const uuidTables = [
      "user_notifications",
      "push_subscriptions",
      "user_crm_integrations",
      "community_profiles",
      "community_likes",
      "messages",
      "conversations",
      "obd_layouts",
      "obd_alerts",
      "obd_user_preferences",
      "obd_ai_reports",
      "obd_achievements",
      "charging_station_reviews",
      "acceleration_tests",
      "vehicle_reports",
      "user_roles",
    ] as const;

    for (const table of uuidTables) {
      const { error } = await (supabaseAdmin as any).from(table).delete().eq("user_id", authId);
      if (error) console.error(`[delete-account] ${table}:`, error.message);
    }

    // Tabelas com user_id = id interno (inteiro)
    if (appUserId != null) {
      for (const table of ["user_vehicles", "favorites", "ad_drafts"] as const) {
        const { error } = await (supabaseAdmin as any).from(table).delete().eq("user_id", appUserId);
        if (error) console.error(`[delete-account] ${table}:`, error.message);
      }
      const { error: userErr } = await supabaseAdmin.from("users").delete().eq("id", appUserId);
      if (userErr) console.error("[delete-account] users:", userErr.message);
    }

    // Registro de autenticação (remove o acesso definitivamente)
    const { error: authErr } = await supabaseAdmin.auth.admin.deleteUser(authId);
    if (authErr) throw new Error(`Não foi possível excluir a conta: ${authErr.message}`);

    return { ok: true };
  });