/**
 * Política de versão do app (Android/iOS) guardada em app_settings.
 *
 * - getAppVersionPolicy: leitura pública (o app consulta ao abrir).
 * - saveAppVersionPolicy: admin define versão mínima/recomendada e links.
 * - notifyOutdatedUsers: admin dispara push apenas para quem está desatualizado,
 *   sem repetir para quem já atualizou.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const SETTINGS_KEY = "app_version_policy";

const PlatformPolicy = z.object({
  min: z.string().max(20).default(""),
  latest: z.string().max(20).default(""),
  url: z.string().max(300).default(""),
});
const PolicySchema = z.object({
  ios: PlatformPolicy,
  android: PlatformPolicy,
});
export type AppVersionPolicy = z.infer<typeof PolicySchema>;

const DEFAULT_POLICY: AppVersionPolicy = {
  ios: { min: "", latest: "", url: "https://apps.apple.com/br/app/volticar/id6791201667" },
  android: {
    min: "",
    latest: "",
    url: "https://play.google.com/store/apps/details?id=br.com.volticar.hub",
  },
};

export const getAppVersionPolicy = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", SETTINGS_KEY)
    .maybeSingle();
  const parsed = PolicySchema.safeParse(data?.value ?? null);
  return parsed.success ? parsed.data : DEFAULT_POLICY;
});

async function assertAdmin(context: { supabase: unknown; userId: string }) {
  const { data: isAdmin } = await (
    context.supabase as {
      rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: unknown }>;
    }
  ).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Forbidden");
}

export const saveAppVersionPolicy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => PolicySchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as { supabase: unknown; userId: string });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_settings").upsert(
      {
        key: SETTINGS_KEY,
        value: data,
        updated_at: new Date().toISOString(),
        updated_by: (context as { userId: string }).userId,
      },
      { onConflict: "key" },
    );
    if (error) throw error;
    return { ok: true };
  });

/** Lista aparelhos por versão instalada (admin) — base do aviso de atualização. */
export const listAppVersions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as { supabase: unknown; userId: string });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("platform, app_version, user_id")
      .in("platform", ["ios", "android"]);
    if (error) throw error;
    const map = new Map<string, { platform: string; app_version: string; devices: number }>();
    for (const row of data ?? []) {
      const version = (row.app_version as string | null) ?? "desconhecida";
      const key = `${row.platform}|${version}`;
      const cur = map.get(key) ?? {
        platform: row.platform as string,
        app_version: version,
        devices: 0,
      };
      cur.devices += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort(
      (a, b) => a.platform.localeCompare(b.platform) || b.devices - a.devices,
    );
  });

const NotifySchema = z.object({
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(300),
});

/** Envia push de "atualize o app" só para quem está abaixo da versão recomendada. */
export const notifyOutdatedUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => NotifySchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as { supabase: unknown; userId: string });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { compareVersions } = await import("@/lib/version-compare");
    const { sendPushToUser } = await import("@/lib/push-send.server");

    const { data: policyRow } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", SETTINGS_KEY)
      .maybeSingle();
    const policy = PolicySchema.safeParse(policyRow?.value ?? null).data ?? DEFAULT_POLICY;

    const { data: devices, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("user_id, platform, app_version")
      .in("platform", ["ios", "android"]);
    if (error) throw error;

    const targets = new Set<string>();
    for (const d of devices ?? []) {
      const plat = d.platform === "ios" ? "ios" : "android";
      const latest = policy[plat].latest;
      if (!latest) continue;
      const current = (d.app_version as string | null) ?? "0.0.0";
      if (compareVersions(current, latest) < 0) targets.add(d.user_id as string);
    }

    let sent = 0;
    let failed = 0;
    for (const userId of targets) {
      const r = await sendPushToUser(supabaseAdmin, {
        userId,
        title: data.title,
        body: data.body,
        link: "/",
        data: { kind: "app_update" },
      });
      sent += r.sent;
      failed += r.failed;
    }
    return { users: targets.size, sent, failed };
  });
