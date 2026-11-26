/**
 * Server functions de registro e diagnóstico de Push Notifications.
 *
 * - saveNativePushToken: grava/atualiza um token de aparelho do usuário logado.
 * - logPushAttempt: registra uma tentativa (sucesso ou falha) para diagnóstico.
 * - getMyPushDiagnostic: devolve último aparelho conectado + últimas tentativas
 *   do usuário logado (usado na tela de diagnóstico).
 * - listRecentPushAttempts: admin — últimas tentativas de qualquer usuário.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

type Ctx = { supabase: unknown; userId: string };

const SavePushTokenSchema = z.object({
  endpoint: z.string().min(10),
  platform: z.enum(["ios", "android", "web"]),
  provider: z.enum(["apns", "fcm", "web"]),
  user_agent: z.string().nullable().optional(),
  app_build: z.string().nullable().optional(),
  device_id: z.string().max(120).nullable().optional(),
  app_version: z.string().max(40).nullable().optional(),
  device_model: z.string().max(80).nullable().optional(),
  os_version: z.string().max(40).nullable().optional(),
});

export const saveNativePushToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SavePushTokenSchema.parse(d))
  .handler(async ({ data, context }: { data: z.infer<typeof SavePushTokenSchema>; context: Ctx }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Um aparelho = uma linha ATIVA, e ela pertence à conta autenticada agora.
    // 1) tokens antigos da MESMA conta no mesmo aparelho (rotação Apple/Google);
    // 2) vínculos de OUTRAS contas no mesmo aparelho (troca de conta) — o
    //    aparelho é "tomado" pela conta atual e a anterior deixa de receber.
    if (data.device_id) {
      try {
        await supabaseAdmin
          .from("push_subscriptions")
          .delete()
          .eq("user_id", context.userId)
          .eq("device_id", data.device_id)
          .neq("endpoint", data.endpoint);
        await supabaseAdmin
          .from("push_subscriptions")
          .update({ is_active: false, logout_at: new Date().toISOString() })
          .eq("device_id", data.device_id)
          .neq("user_id", context.userId);
      } catch (e) {
        console.warn("[push] limpeza de token antigo falhou", e);
      }
    }
    // O mesmo token físico nunca pode ficar ativo em duas contas.
    try {
      await supabaseAdmin
        .from("push_subscriptions")
        .update({ is_active: false, logout_at: new Date().toISOString() })
        .eq("endpoint", data.endpoint)
        .neq("user_id", context.userId);
    } catch (e) {
      console.warn("[push] desativação de token cruzado falhou", e);
    }
    const { data: row, error } = await supabaseAdmin
      .from("push_subscriptions")
      .upsert(
        {
          user_id: context.userId,
          endpoint: data.endpoint,
          platform: data.platform,
          provider: data.provider,
          user_agent: data.user_agent ?? null,
          device_id: data.device_id ?? null,
          app_version: data.app_version ?? null,
          device_model: data.device_model ?? null,
          os_version: data.os_version ?? null,
          is_active: true,
          logout_at: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "endpoint" },
      )
      .select("id, updated_at")
      .single();

    // best-effort: também grava uma tentativa de sucesso
    try {
      await supabaseAdmin.from("push_register_attempts").insert({
        user_id: context.userId,
        platform: data.platform,
        provider: data.provider,
        permission: "granted",
        step: "save",
        status: error ? "fail" : "ok",
        reason: error?.message ?? null,
        token_prefix: data.endpoint.slice(0, 12),
        user_agent: data.user_agent ?? null,
        app_build: data.app_build ?? null,
      });
    } catch (e) {
      console.warn("[push] log attempt failed", e);
    }

    if (error) throw error;
    return { ok: true, id: row.id as string, updated_at: row.updated_at as string };
  });

const LogPushAttemptSchema = z.object({
  platform: z.enum(["ios", "android", "web"]).nullable().optional(),
  provider: z.enum(["apns", "fcm", "web"]).nullable().optional(),
  permission: z.string().max(40).nullable().optional(),
  step: z.enum(["permission", "token", "save", "verify"]),
  status: z.enum(["ok", "fail", "skipped"]),
  reason: z.string().max(500).nullable().optional(),
  token_prefix: z.string().max(40).nullable().optional(),
  user_agent: z.string().max(500).nullable().optional(),
  app_build: z.string().max(80).nullable().optional(),
});

const SaveAnonPushTokenSchema = SavePushTokenSchema.extend({
  device_id: z.string().min(4).max(120),
});

/**
 * Registro de push SEM login: o aparelho passa a receber os avisos gerais
 * enviados pela Central de Push assim que concede a permissão, mesmo que
 * ninguém tenha entrado numa conta.
 *
 * Segurança: função pública, mas só grava um token de aparelho (nenhum dado
 * é lido nem devolvido). Se o token já pertence a uma conta, o vínculo é
 * preservado — nunca "rebaixamos" um aparelho logado para anônimo.
 */
export const saveAnonymousPushToken = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => SaveAnonPushTokenSchema.parse(d))
  .handler(async ({ data }: { data: z.infer<typeof SaveAnonPushTokenSchema> }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, user_id")
      .eq("endpoint", data.endpoint)
      .maybeSingle();

    const patch = {
      platform: data.platform,
      provider: data.provider,
      user_agent: data.user_agent ?? null,
      device_id: data.device_id,
      app_version: data.app_version ?? null,
      device_model: data.device_model ?? null,
      os_version: data.os_version ?? null,
      is_active: true,
      logout_at: null,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      const { error } = await supabaseAdmin
        .from("push_subscriptions")
        .update(patch)
        .eq("id", existing.id);
      if (error) throw error;
      return { ok: true, anonymous: existing.user_id == null };
    }

    // Aparelho anônimo: uma linha por device_id.
    const { data: anonRow } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id")
      .eq("device_id", data.device_id)
      .is("user_id", null)
      .maybeSingle();

    if (anonRow) {
      const { error } = await supabaseAdmin
        .from("push_subscriptions")
        .update({ ...patch, endpoint: data.endpoint })
        .eq("id", anonRow.id);
      if (error) throw error;
      return { ok: true, anonymous: true };
    }

    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .insert({ ...patch, endpoint: data.endpoint, user_id: null });
    if (error) throw error;
    return { ok: true, anonymous: true };
  });


export const logPushAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => LogPushAttemptSchema.parse(d))
  .handler(async ({ data, context }: { data: z.infer<typeof LogPushAttemptSchema>; context: Ctx }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_register_attempts").insert({
      user_id: context.userId,
      platform: data.platform ?? null,
      provider: data.provider ?? null,
      permission: data.permission ?? null,
      step: data.step,
      status: data.status,
      reason: data.reason ?? null,
      token_prefix: data.token_prefix ?? null,
      user_agent: data.user_agent ?? null,
      app_build: data.app_build ?? null,
    });
    if (error) console.warn("[push] logPushAttempt error", error.message);
    return { ok: !error };
  });

const ReleaseDeviceSchema = z.object({
  device_id: z.string().max(120).nullable().optional(),
  endpoint: z.string().max(500).nullable().optional(),
});

/**
 * Logout: desfaz o vínculo entre a conta autenticada e este aparelho.
 * Nunca apaga conversas nem notificações — apenas encerra a entrega de push
 * para a conta que está saindo.
 */
export const releaseDeviceOnLogout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ReleaseDeviceSchema.parse(d ?? {}))
  .handler(async ({ data, context }: { data: z.infer<typeof ReleaseDeviceSchema>; context: Ctx }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // O aparelho não deixa de existir no logout: ele volta a ser anônimo e
    // continua recebendo os avisos gerais da Central de Push. O que acaba é o
    // vínculo com a conta (nada pessoal é entregue).
    const patch = { user_id: null, is_active: true, logout_at: new Date().toISOString() };
    let released = 0;
    if (data.device_id) {
      // Só pode existir uma linha anônima por aparelho.
      await supabaseAdmin
        .from("push_subscriptions")
        .delete()
        .eq("device_id", data.device_id)
        .is("user_id", null);
      const { data: rows } = await supabaseAdmin
        .from("push_subscriptions")
        .update(patch)
        .eq("user_id", context.userId)
        .eq("device_id", data.device_id)
        .select("id");
      released += rows?.length ?? 0;
    }
    if (data.endpoint) {
      const { data: rows } = await supabaseAdmin
        .from("push_subscriptions")
        .update(patch)
        .eq("user_id", context.userId)
        .eq("endpoint", data.endpoint)
        .select("id");
      released += rows?.length ?? 0;
    }
    return { ok: true, released };
  });

export const getMyPushDiagnostic = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }: { context: Ctx }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [subs, attempts] = await Promise.all([
      supabaseAdmin
        .from("push_subscriptions")
        .select("id, platform, provider, endpoint, user_agent, created_at, updated_at, last_used_at")
        .eq("user_id", context.userId)
        .order("updated_at", { ascending: false })
        .limit(10),
      supabaseAdmin
        .from("push_register_attempts")
        .select("id, platform, provider, permission, step, status, reason, token_prefix, user_agent, app_build, created_at")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    return {
      devices: (subs.data ?? []).map((d) => ({
        id: d.id as string,
        platform: d.platform as string,
        provider: d.provider as string,
        token_prefix: `${(d.endpoint as string).slice(0, 12)}…`,
        user_agent: d.user_agent as string | null,
        created_at: d.created_at as string,
        updated_at: d.updated_at as string,
        last_used_at: d.last_used_at as string | null,
      })),
      attempts: attempts.data ?? [],
    };
  });

export const listRecentPushAttempts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }: { context: Ctx }) => {
    const { data: isAdmin } = await (
      context.supabase as { rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: unknown }> }
    ).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("push_register_attempts")
      .select("id, user_id, platform, provider, permission, step, status, reason, token_prefix, user_agent, app_build, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    const userIds = Array.from(new Set((rows ?? []).map((r) => r.user_id as string).filter(Boolean)));
    const { data: users } = userIds.length
      ? await supabaseAdmin.from("users").select("auth_user_id, name, email").in("auth_user_id", userIds)
      : { data: [] as Array<{ auth_user_id: string; name: string | null; email: string | null }> };
    const byUser = new Map(
      (users ?? []).map((u) => [u.auth_user_id as string, u as { name: string | null; email: string | null }]),
    );
    return (rows ?? []).map((r) => {
      const u = r.user_id ? byUser.get(r.user_id as string) : undefined;
      return {
        ...r,
        user_name: u?.name ?? null,
        user_email: u?.email ?? null,
      };
    });
  });
