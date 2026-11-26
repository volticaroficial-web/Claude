import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden");
}

export type AdminCrmRow = {
  user_id: string;
  enabled: boolean;
  lead_email: string | null;
  provider_hint: string | null;
  updated_by_admin: string | null;
  updated_at: string;
  created_at: string;
  user_email: string | null;
  user_name: string | null;
  total_sent: number;
  total_failed: number;
  last_sent_at: string | null;
};

export const listCrmIntegrations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { q?: string; onlyEnabled?: boolean }) => d ?? {})
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = supabaseAdmin
      .from("user_crm_integrations")
      .select("user_id, enabled, lead_email, provider_hint, updated_by_admin, updated_at, created_at")
      .order("updated_at", { ascending: false })
      .limit(500);
    if (data.onlyEnabled) q = q.eq("enabled", true);
    const { data: integrations, error } = await q;
    if (error) throw new Error(error.message);

    const list = integrations ?? [];
    const userIds = list.map((r) => r.user_id);

    const [{ data: users }, { data: logs }] = await Promise.all([
      userIds.length
        ? supabaseAdmin.from("users").select("auth_user_id, email, name").in("auth_user_id", userIds)
        : Promise.resolve({ data: [] as any[] }),
      userIds.length
        ? supabaseAdmin
            .from("crm_lead_log")
            .select("user_id, status, created_at")
            .in("user_id", userIds)
            .order("created_at", { ascending: false })
            .limit(5000)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const userMap = new Map<string, { email: string | null; name: string | null }>();
    for (const u of users ?? []) userMap.set(u.auth_user_id, { email: u.email, name: u.name });

    const stats = new Map<string, { sent: number; failed: number; last: string | null }>();
    for (const l of logs ?? []) {
      const s = stats.get(l.user_id) ?? { sent: 0, failed: 0, last: null };
      if (l.status === "sent") {
        s.sent += 1;
        if (!s.last) s.last = l.created_at;
      } else if (l.status === "failed") {
        s.failed += 1;
      }
      stats.set(l.user_id, s);
    }

    const rows: AdminCrmRow[] = list.map((r) => ({
      user_id: r.user_id,
      enabled: r.enabled,
      lead_email: r.lead_email,
      provider_hint: r.provider_hint,
      updated_by_admin: r.updated_by_admin,
      updated_at: r.updated_at,
      created_at: r.created_at,
      user_email: userMap.get(r.user_id)?.email ?? null,
      user_name: userMap.get(r.user_id)?.name ?? null,
      total_sent: stats.get(r.user_id)?.sent ?? 0,
      total_failed: stats.get(r.user_id)?.failed ?? 0,
      last_sent_at: stats.get(r.user_id)?.last ?? null,
    }));

    const search = (data.q || "").trim().toLowerCase();
    const filtered = search
      ? rows.filter(
          (r) =>
            r.user_email?.toLowerCase().includes(search) ||
            r.user_name?.toLowerCase().includes(search) ||
            r.lead_email?.toLowerCase().includes(search),
        )
      : rows;

    return { items: filtered };
  });

export const adminUpdateCrmIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { user_id: string; enabled: boolean; lead_email: string | null; provider_hint?: string | null; notifyUser?: boolean }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const email = (data.lead_email || "").trim() || null;
    if (data.enabled && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      throw new Error("Informe um e-mail válido para ativar.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("user_crm_integrations")
      .upsert(
        {
          user_id: data.user_id,
          enabled: !!data.enabled,
          lead_email: email,
          provider_hint: (data.provider_hint || "").trim() || null,
          updated_by_admin: context.userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
    if (error) throw new Error(error.message);

    // Notifica o usuário (opção A do plano). Fire-and-forget não vale — Worker
    // pode descartar. Executamos e ignoramos erro para não travar o admin.
    if (data.notifyUser !== false) {
      try {
        const { notifyUserCrmChangedByAdmin } = await import("./crm-lead-dispatch.server");
        await notifyUserCrmChangedByAdmin(supabaseAdmin, data.user_id, email, !!data.enabled);
      } catch (e) {
        console.error("[crm admin] notify user failed:", e);
      }
    }
    return { ok: true };
  });

export const adminSendCrmTestEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { user_id: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { dispatchCrmTestEmail } = await import("./crm-lead-dispatch.server");
    const res = await dispatchCrmTestEmail(supabaseAdmin, data.user_id, true);
    if (!res.ok) throw new Error(res.error || "Falha ao enviar e-mail de teste.");
    return res;
  });

export const adminGetCrmLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { user_id: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const limit = Math.min(Math.max(data.limit ?? 30, 1), 200);
    const { data: rows, error } = await supabaseAdmin
      .from("crm_lead_log")
      .select("id, listing_id, listing_message_id, recipient_email, buyer_email, status, error, subject, created_at")
      .eq("user_id", data.user_id)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return { items: rows ?? [] };
  });