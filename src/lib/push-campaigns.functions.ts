/**
 * Server functions da Central de Push Notifications.
 * - previewPushAudience: conta usuários alvo de um filtro
 * - listPushCampaigns / getPushCampaign
 * - sendPushCampaign: cria e dispara campanha imediatamente
 * - listPushTemplates / savePushTemplate / deletePushTemplate
 * - listPushCities: cidades disponíveis para segmentação
 *
 * Todas restritas a admins (has_role).
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const FilterSchema = z.object({
  audience: z.enum(["all", "profile_type", "city", "user"]),
  types: z.array(z.enum(["workshop", "charging_station", "garage"])).optional(),
  cities: z.array(z.string()).optional(),
  auth_user_id: z.string().uuid().optional(),
});

const CampaignSchema = z.object({
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(500),
  url: z.string().optional().nullable(),
  image_url: z.string().optional().nullable(),
  target_filter: FilterSchema,
});

type Ctx = { supabase: any; userId: string };

async function assertAdmin(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Forbidden");
}


export const previewPushAudience = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => FilterSchema.parse(d))
  .handler(async ({ data, context }: { data: z.infer<typeof FilterSchema>; context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // "Todos" agora significa todo aparelho ativo — inclusive quem baixou o
    // app e ainda não entrou em nenhuma conta.
    if (data.audience === "all") {
      const { count } = await supabaseAdmin
        .from("push_subscriptions")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true)
        .in("provider", ["fcm", "apns"]);
      const { data: users } = await supabaseAdmin.rpc("push_resolve_audience", { _filter: data });
      return { users: (users as { auth_user_id: string }[] | null ?? []).length, devices: count ?? 0 };
    }
    const { data: users, error } = await supabaseAdmin.rpc("push_resolve_audience", { _filter: data });
    if (error) throw error;
    const userIds = (users as { auth_user_id: string }[] | null ?? []).map((u) => u.auth_user_id);
    if (userIds.length === 0) return { users: 0, devices: 0 };
    const { count } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .in("user_id", userIds);
    return { users: userIds.length, devices: count ?? 0 };
  });

export const listPushCities = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }: { context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [w, c] = await Promise.all([
      supabaseAdmin.from("workshops").select("city").not("city", "is", null),
      supabaseAdmin.from("charging_stations").select("city").not("city", "is", null),
    ]);
    const set = new Set<string>();
    (w.data ?? []).forEach((r: { city: string | null }) => r.city && set.add(r.city));
    (c.data ?? []).forEach((r: { city: string | null }) => r.city && set.add(r.city));
    return Array.from(set).sort();
  });

export const searchPushUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ q: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data, context }: { data: { q: string }; context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const q = `%${data.q.toLowerCase()}%`;
    const { data: users } = await supabaseAdmin
      .from("users")
      .select("id, auth_user_id, name, email, phone")
      .or(`email.ilike.${q},name.ilike.${q},phone.ilike.${q}`)
      .not("auth_user_id", "is", null)
      .limit(20);
    return (users ?? []) as { id: number; auth_user_id: string; name: string | null; email: string | null; phone: string | null }[];
  });

export const sendPushCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CampaignSchema.parse(d))
  .handler(async ({ data, context }: { data: z.infer<typeof CampaignSchema>; context: Ctx }) => {
    await assertAdmin(context);
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
      throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON não configurado");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: campaign, error: cErr } = await supabaseAdmin
      .from("push_campaigns")
      .insert({
        title: data.title,
        body: data.body,
        url: data.url ?? null,
        image_url: data.image_url ?? null,
        target_filter: data.target_filter,
        status: "sending",
        created_by: context.userId,
      })
      .select("id").single();
    if (cErr) throw cErr;
    const { dispatchCampaign } = await import("@/lib/push-dispatch.server");
    const r = await dispatchCampaign(campaign.id);
    return { campaign_id: campaign.id, ...r };
  });

const ScheduleSchema = CampaignSchema.extend({
  scheduled_at: z.string().min(1), // ISO datetime
});

export const schedulePushCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ScheduleSchema.parse(d))
  .handler(async ({ data, context }: { data: z.infer<typeof ScheduleSchema>; context: Ctx }) => {
    await assertAdmin(context);
    const when = new Date(data.scheduled_at);
    if (isNaN(when.getTime()) || when.getTime() < Date.now() - 60_000)
      throw new Error("Data/hora de agendamento inválida (deve ser no futuro)");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // pre-compute audience count
    const { data: audience } = await supabaseAdmin
      .rpc("push_resolve_audience", { _filter: data.target_filter });
    const audienceCount = (audience as { auth_user_id: string }[] | null ?? []).length;
    const { data: row, error } = await supabaseAdmin
      .from("push_campaigns")
      .insert({
        title: data.title,
        body: data.body,
        url: data.url ?? null,
        image_url: data.image_url ?? null,
        target_filter: data.target_filter,
        audience_count: audienceCount,
        status: "scheduled",
        scheduled_at: when.toISOString(),
        created_by: context.userId,
      })
      .select("*").single();
    if (error) throw error;
    return row;
  });

export const cancelPushCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.number().int() }).parse(d))
  .handler(async ({ data, context }: { data: { id: number }; context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("push_campaigns")
      .update({ status: "cancelled" })
      .eq("id", data.id)
      .eq("status", "scheduled")
      .select("*").single();
    if (error) throw error;
    return row;
  });


export const listPushCampaigns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }: { context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("push_campaigns")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return data ?? [];
  });

export const getPushCampaignStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.number().int() }).parse(d))
  .handler(async ({ data, context }: { data: { id: number }; context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: campaign } = await supabaseAdmin
      .from("push_campaigns").select("*").eq("id", data.id).single();
    const { data: deliveries } = await supabaseAdmin
      .from("push_campaign_deliveries")
      .select("status, platform, clicked_at, error")
      .eq("campaign_id", data.id);
    const list = deliveries ?? [];
    const byPlatform: Record<string, number> = {};
    let clicks = 0;
    const byStatus: Record<string, number> = { sent: 0, failed: 0, expired: 0, pending: 0 };
    for (const d of list) {
      byPlatform[d.platform ?? "unknown"] = (byPlatform[d.platform ?? "unknown"] ?? 0) + 1;
      byStatus[d.status] = (byStatus[d.status] ?? 0) + 1;
      if (d.clicked_at) clicks++;
    }
    return { campaign, byPlatform, byStatus, clicks, total: list.length };
  });

export const listPushTemplates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }: { context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("push_templates")
      .select("*").order("created_at", { ascending: false });
    return data ?? [];
  });

export const savePushTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      id: z.number().int().optional(),
      name: z.string().min(1).max(80),
      title: z.string().min(1).max(120),
      body: z.string().min(1).max(500),
      url: z.string().optional().nullable(),
      image_url: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }: { data: any; context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.id) {
      const { data: row } = await supabaseAdmin.from("push_templates")
        .update({ name: data.name, title: data.title, body: data.body, url: data.url, image_url: data.image_url })
        .eq("id", data.id).select("*").single();
      return row;
    }
    const { data: row } = await supabaseAdmin.from("push_templates")
      .insert({
        name: data.name, title: data.title, body: data.body,
        url: data.url, image_url: data.image_url, created_by: context.userId,
      }).select("*").single();
    return row;
  });

export const deletePushTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.number().int() }).parse(d))
  .handler(async ({ data, context }: { data: { id: number }; context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("push_templates").delete().eq("id", data.id);
    return { ok: true };
  });

/**
 * Estatísticas globais de aparelhos conectados para o painel admin.
 * Retorna total de dispositivos, total de usuários únicos com push ativo,
 * breakdown por plataforma e quantos foram registrados nas últimas 24h / 7d.
 */
export const getPushDeviceStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }: { context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: rows, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("user_id, platform, provider, created_at, updated_at")
      .eq("is_active", true);
    if (error) throw error;

    const all = (rows ?? []) as Array<{
      user_id: string;
      platform: string | null;
      provider: string | null;
      created_at: string | null;
      updated_at: string | null;
    }>;

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    const users = new Set<string>();
    const byPlatform: Record<string, number> = { android: 0, ios: 0, web: 0, other: 0 };
    const byProvider: Record<string, number> = { fcm: 0, apns: 0, web: 0, other: 0 };
    let last24h = 0;
    let last7d = 0;
    let active7d = 0; // updated_at within 7d

    for (const r of all) {
      users.add(r.user_id);
      const p = (r.platform ?? "other").toLowerCase();
      byPlatform[p in byPlatform ? p : "other"] += 1;
      const pr = (r.provider ?? "other").toLowerCase();
      byProvider[pr in byProvider ? pr : "other"] += 1;
      const created = r.created_at ? new Date(r.created_at).getTime() : 0;
      const updated = r.updated_at ? new Date(r.updated_at).getTime() : 0;
      if (created && now - created < dayMs) last24h += 1;
      if (created && now - created < 7 * dayMs) last7d += 1;
      if (updated && now - updated < 7 * dayMs) active7d += 1;
    }

    return {
      total_devices: all.length,
      total_users: users.size,
      by_platform: byPlatform,
      by_provider: byProvider,
      registered_last_24h: last24h,
      registered_last_7d: last7d,
      active_last_7d: active7d,
    };
  });

export const listPushDevices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }: { context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: devices, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, platform, provider, user_agent, created_at, updated_at, last_used_at")
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(50);
    if (error) throw error;

    const rows = (devices ?? []) as Array<{
      id: string;
      user_id: string;
      endpoint: string;
      platform: string | null;
      provider: string | null;
      user_agent: string | null;
      created_at: string | null;
      updated_at: string | null;
      last_used_at: string | null;
    }>;
    const userIds = Array.from(new Set(rows.map((d) => d.user_id)));
    const { data: users } = userIds.length
      ? await supabaseAdmin.from("users").select("auth_user_id, name, email").in("auth_user_id", userIds)
      : { data: [] };
    const byUser = new Map((users ?? []).map((u: any) => [u.auth_user_id, u]));

    return rows.map((d) => {
      const user = byUser.get(d.user_id) as { name?: string | null; email?: string | null } | undefined;
      return {
        id: d.id,
        user_id: d.user_id,
        user_name: user?.name ?? null,
        user_email: user?.email ?? null,
        platform: d.platform ?? "other",
        provider: d.provider ?? "other",
        token_prefix: `${d.endpoint.slice(0, 12)}…`,
        user_agent: d.user_agent,
        created_at: d.created_at,
        updated_at: d.updated_at,
        last_used_at: d.last_used_at,
      };
    });
  });


// Calendário: cria ou edita uma mensagem como rascunho ou agendada.
const UpsertSchema = CampaignSchema.extend({
  id: z.number().int().optional(),
  mode: z.enum(["draft", "scheduled"]),
  scheduled_at: z.string().min(1),
});

export const upsertPushCalendarCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => UpsertSchema.parse(d))
  .handler(async ({ data, context }: { data: z.infer<typeof UpsertSchema>; context: Ctx }) => {
    await assertAdmin(context);
    const when = new Date(data.scheduled_at);
    if (isNaN(when.getTime())) throw new Error("Data inválida");
    if (data.mode === "scheduled" && when.getTime() < Date.now() - 60_000)
      throw new Error("Para agendar, escolha um horário no futuro");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: audience } = await supabaseAdmin.rpc("push_resolve_audience", { _filter: data.target_filter });
    const row = {
      title: data.title,
      body: data.body,
      url: data.url ?? null,
      image_url: data.image_url ?? null,
      target_filter: data.target_filter,
      audience_count: ((audience as any[] | null) ?? []).length,
      status: data.mode,
      scheduled_at: when.toISOString(),
    };
    if (data.id) {
      const { data: r, error } = await supabaseAdmin
        .from("push_campaigns").update(row).eq("id", data.id)
        .in("status", ["draft", "scheduled", "cancelled"]).select("*").single();
      if (error) throw new Error("Só é possível editar rascunhos ou mensagens na fila");
      return r;
    }
    const { data: r, error } = await supabaseAdmin
      .from("push_campaigns").insert({ ...row, created_by: context.userId }).select("*").single();
    if (error) throw error;
    return r;
  });

export const deletePushDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.number().int() }).parse(d))
  .handler(async ({ data, context }: { data: { id: number }; context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_campaigns").delete().eq("id", data.id).eq("status", "draft");
    if (error) throw error;
    return { ok: true };
  });
