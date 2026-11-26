import { createServerFn } from "@tanstack/react-start";

/**
 * Registra a primeira abertura do app em um aparelho (e atualiza a última
 * abertura nas seguintes). Chamada apenas pelo app nativo — serve para medir
 * instalações reais, complementando os números oficiais das lojas.
 */
export const trackAppInstall = createServerFn({ method: "POST" })
  .inputValidator(
    (input: {
      deviceId: string;
      platform: "ios" | "android";
      osVersion?: string | null;
      appVersion?: string | null;
      buildNumber?: string | null;
      deviceModel?: string | null;
      locale?: string | null;
      authUserId?: string | null;
    }) => input,
  )
  .handler(async ({ data }) => {
    const deviceId = String(data.deviceId || "").slice(0, 128);
    if (!deviceId) return { ok: false as const };
    if (data.platform !== "ios" && data.platform !== "android") return { ok: false as const };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();

    const { data: existing } = await supabaseAdmin
      .from("app_installs")
      .select("id, open_count")
      .eq("device_id", deviceId)
      .maybeSingle();

    if (existing) {
      await supabaseAdmin
        .from("app_installs")
        .update({
          last_open_at: now,
          open_count: ((existing as { open_count: number }).open_count ?? 0) + 1,
          app_version: data.appVersion ?? null,
          build_number: data.buildNumber ?? null,
          os_version: data.osVersion ?? null,
          auth_user_id: data.authUserId ?? null,
        })
        .eq("device_id", deviceId);
      return { ok: true as const, firstOpen: false };
    }

    await supabaseAdmin.from("app_installs").insert({
      device_id: deviceId,
      platform: data.platform,
      os_version: data.osVersion ?? null,
      app_version: data.appVersion ?? null,
      build_number: data.buildNumber ?? null,
      device_model: data.deviceModel ?? null,
      locale: data.locale ?? null,
      auth_user_id: data.authUserId ?? null,
      first_open_at: now,
      last_open_at: now,
      open_count: 1,
    });
    return { ok: true as const, firstOpen: true };
  });

/** Resumo de instalações para o painel administrativo. */
export const getAppInstallStats = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdminFromRequest } = await import("./app-install.server");
  await requireAdminFromRequest();

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("app_installs")
    .select("platform, first_open_at, last_open_at, app_version")
    .order("first_open_at", { ascending: false })
    .limit(5000);

  const rows = (data ?? []) as {
    platform: string;
    first_open_at: string;
    last_open_at: string;
    app_version: string | null;
  }[];
  const since = (days: number) => Date.now() - days * 86400000;
  const count = (fn: (r: (typeof rows)[number]) => boolean) => rows.filter(fn).length;

  const byDay = new Map<string, number>();
  for (const r of rows) {
    const day = r.first_open_at.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }

  return {
    total: rows.length,
    ios: count((r) => r.platform === "ios"),
    android: count((r) => r.platform === "android"),
    last7: count((r) => new Date(r.first_open_at).getTime() >= since(7)),
    last30: count((r) => new Date(r.first_open_at).getTime() >= since(30)),
    activeLast30: count((r) => new Date(r.last_open_at).getTime() >= since(30)),
    daily: [...byDay.entries()]
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .slice(-30)
      .map(([day, installs]) => ({ day, installs })),
  };
});
