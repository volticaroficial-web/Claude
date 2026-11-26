// Controle de acesso ao módulo OBD2 (beta fechado).
// A liberação é sempre resolvida pelo e-mail da sessão autenticada — nunca
// por valor enviado pelo cliente.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ObdAccessCheck = {
  allowed: boolean;
  reason:
    | "admin"
    | "public"
    | "allowlist"
    | "blocked"
    | "expired"
    | "not_listed"
    | "anonymous";
  email: string | null;
  isAdmin: boolean;
  publicAccess: boolean;
};

export type ObdAccessRow = {
  id: string;
  email: string;
  auth_user_id: string | null;
  status: "allowed" | "blocked";
  note: string | null;
  expires_at: string | null;
  last_seen_at: string | null;
  created_at: string;
  has_account: boolean;
  events: number;
  sessions: number;
  total_ms: number;
  last_event_at: string | null;
};

const PUBLIC_KEY = "obd_public_access";

async function isAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  return Boolean(data);
}

async function assertAdmin(context: { supabase: any; userId: string }) {
  if (!(await isAdmin(context))) throw new Error("Forbidden");
}

async function readPublicFlag(admin: any): Promise<boolean> {
  const { data } = await admin
    .from("app_settings")
    .select("value")
    .eq("key", PUBLIC_KEY)
    .maybeSingle();
  const raw = (data as any)?.value;
  if (raw && typeof raw === "object") return Boolean(raw.enabled);
  return raw === true || raw === "true";
}

async function emailOf(admin: any, userId: string): Promise<string | null> {
  const { data } = await admin
    .from("users")
    .select("email")
    .eq("auth_user_id", userId)
    .maybeSingle();
  const email = (data as any)?.email;
  if (email) return String(email).trim().toLowerCase();
  const { data: authUser } = await admin.auth.admin.getUserById(userId);
  const fallback = authUser?.user?.email;
  return fallback ? String(fallback).trim().toLowerCase() : null;
}

/** Verificação de acesso do usuário autenticado. */
export const checkObdAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ObdAccessCheck> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = await isAdmin(context);
    const email = await emailOf(supabaseAdmin, context.userId);
    const publicAccess = await readPublicFlag(supabaseAdmin);

    if (admin) return { allowed: true, reason: "admin", email, isAdmin: true, publicAccess };
    if (publicAccess) return { allowed: true, reason: "public", email, isAdmin: false, publicAccess };
    if (!email) return { allowed: false, reason: "anonymous", email, isAdmin: false, publicAccess };

    const { data: row } = await supabaseAdmin
      .from("obd_access")
      .select("id, status, expires_at, auth_user_id")
      .ilike("email", email)
      .maybeSingle();

    if (!row) return { allowed: false, reason: "not_listed", email, isAdmin: false, publicAccess };
    if ((row as any).status === "blocked")
      return { allowed: false, reason: "blocked", email, isAdmin: false, publicAccess };

    const exp = (row as any).expires_at;
    if (exp && new Date(exp).getTime() < Date.now())
      return { allowed: false, reason: "expired", email, isAdmin: false, publicAccess };

    // Vincula a conta na primeira verificação e marca presença.
    await supabaseAdmin
      .from("obd_access")
      .update({
        auth_user_id: (row as any).auth_user_id ?? context.userId,
        last_seen_at: new Date().toISOString(),
      })
      .eq("id", (row as any).id);

    return { allowed: true, reason: "allowlist", email, isAdmin: false, publicAccess };
  });

/** Telemetria de uso — gravada apenas para a sessão autenticada. */
export const logObdAccessEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: {
    eventType: string;
    route?: string | null;
    detail?: string | null;
    durationMs?: number | null;
    platform?: string | null;
    deviceModel?: string | null;
    appVersion?: string | null;
  }) => input)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = await emailOf(supabaseAdmin, context.userId);
    await supabaseAdmin.from("obd_access_events").insert({
      auth_user_id: context.userId,
      email,
      event_type: String(data.eventType).slice(0, 60),
      route: data.route ?? null,
      detail: data.detail ? String(data.detail).slice(0, 300) : null,
      duration_ms:
        typeof data.durationMs === "number" && Number.isFinite(data.durationMs)
          ? Math.max(0, Math.round(data.durationMs))
          : null,
      platform: data.platform ?? null,
      device_model: data.deviceModel ?? null,
      app_version: data.appVersion ?? null,
    });
    if (email) {
      await supabaseAdmin
        .from("obd_access")
        .update({ last_seen_at: new Date().toISOString() })
        .ilike("email", email);
    }
    return { ok: true };
  });

/* ----------------------------- Admin ----------------------------- */

export const getObdAccessOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const publicAccess = await readPublicFlag(supabaseAdmin);

    const { data: rows } = await supabaseAdmin
      .from("obd_access")
      .select("id, email, auth_user_id, status, note, expires_at, last_seen_at, created_at")
      .order("created_at", { ascending: false });

    const { data: events } = await supabaseAdmin
      .from("obd_access_events")
      .select("email, event_type, duration_ms, created_at")
      .order("created_at", { ascending: false })
      .limit(5000);

    const byEmail = new Map<string, { events: number; sessions: number; total_ms: number; last: string | null }>();
    for (const e of (events ?? []) as any[]) {
      const key = String(e.email ?? "").toLowerCase();
      if (!key) continue;
      const acc = byEmail.get(key) ?? { events: 0, sessions: 0, total_ms: 0, last: null };
      acc.events += 1;
      if (e.event_type === "session_end") acc.sessions += 1;
      acc.total_ms += Number(e.duration_ms ?? 0) || 0;
      if (!acc.last || e.created_at > acc.last) acc.last = e.created_at;
      byEmail.set(key, acc);
    }

    const items: ObdAccessRow[] = ((rows ?? []) as any[]).map((r) => {
      const stat = byEmail.get(String(r.email).toLowerCase());
      return {
        id: r.id,
        email: r.email,
        auth_user_id: r.auth_user_id,
        status: r.status,
        note: r.note,
        expires_at: r.expires_at,
        last_seen_at: r.last_seen_at,
        created_at: r.created_at,
        has_account: Boolean(r.auth_user_id),
        events: stat?.events ?? 0,
        sessions: stat?.sessions ?? 0,
        total_ms: stat?.total_ms ?? 0,
        last_event_at: stat?.last ?? null,
      };
    });

    const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const activos = new Set(
      ((events ?? []) as any[])
        .filter((e) => new Date(e.created_at).getTime() >= weekAgo)
        .map((e) => String(e.email ?? "").toLowerCase())
        .filter(Boolean),
    );
    const durations = ((events ?? []) as any[])
      .map((e) => Number(e.duration_ms ?? 0))
      .filter((n) => n > 0);

    return {
      publicAccess,
      items,
      summary: {
        allowed: items.filter((i) => i.status === "allowed").length,
        blocked: items.filter((i) => i.status === "blocked").length,
        active7d: activos.size,
        avgSessionMs: durations.length
          ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
          : 0,
      },
    };
  });

export const setObdPublicAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { enabled: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("app_settings")
      .upsert({ key: PUBLIC_KEY, value: { enabled: Boolean(data.enabled) } }, { onConflict: "key" });
    return { ok: true, enabled: Boolean(data.enabled) };
  });

export const grantObdAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { emails: string; note?: string | null; expiresAt?: string | null }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const raw = String(data.emails ?? "")
      .split(/[\s,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const unique = Array.from(new Set(raw));
    const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

    const results: { email: string; status: string }[] = [];
    for (const email of unique) {
      if (!valid.test(email)) {
        results.push({ email, status: "invalido" });
        continue;
      }
      const { data: userRow } = await supabaseAdmin
        .from("users")
        .select("auth_user_id")
        .ilike("email", email)
        .maybeSingle();
      const authUserId = (userRow as any)?.auth_user_id ?? null;

      const { data: existing } = await supabaseAdmin
        .from("obd_access")
        .select("id, status")
        .ilike("email", email)
        .maybeSingle();

      if (existing) {
        await supabaseAdmin
          .from("obd_access")
          .update({
            status: "allowed",
            auth_user_id: authUserId ?? (existing as any).auth_user_id ?? null,
            note: data.note ?? null,
            expires_at: data.expiresAt ?? null,
            granted_by: context.userId,
          })
          .eq("id", (existing as any).id);
        results.push({
          email,
          status: (existing as any).status === "allowed" ? "ja_liberado" : "reliberado",
        });
      } else {
        const { error } = await supabaseAdmin.from("obd_access").insert({
          email,
          auth_user_id: authUserId,
          status: "allowed",
          note: data.note ?? null,
          expires_at: data.expiresAt ?? null,
          granted_by: context.userId,
        });
        if (error) results.push({ email, status: `erro: ${error.message}` });
        else results.push({ email, status: authUserId ? "liberado" : "pre_autorizado" });
      }
    }
    return { results };
  });

export const updateObdAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: {
    id: string;
    action: "block" | "allow" | "remove" | "expire";
    expiresAt?: string | null;
  }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.action === "remove") {
      await supabaseAdmin.from("obd_access").delete().eq("id", data.id);
      return { ok: true };
    }
    if (data.action === "expire") {
      await supabaseAdmin
        .from("obd_access")
        .update({ expires_at: data.expiresAt ?? null })
        .eq("id", data.id);
      return { ok: true };
    }
    await supabaseAdmin
      .from("obd_access")
      .update({ status: data.action === "block" ? "blocked" : "allowed" })
      .eq("id", data.id);
    return { ok: true };
  });

export const getObdAccessEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string; limit?: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("obd_access_events")
      .select("id, event_type, route, detail, duration_ms, platform, device_model, app_version, created_at")
      .ilike("email", String(data.email).toLowerCase())
      .order("created_at", { ascending: false })
      .limit(Math.min(Math.max(data.limit ?? 200, 1), 1000));
    return { items: (rows ?? []) as any[] };
  });
