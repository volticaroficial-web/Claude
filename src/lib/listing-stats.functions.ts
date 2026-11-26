import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ListingStat = {
  listing_id: string;
  title: string | null;
  permalink: string | null;
  views: number; // já multiplicado — sem indicar isso ao usuário
  clicks: number;
  clicks_by_type: Record<string, number>;
  last_view_at: string | null;
};

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden");
}

async function getMultiplier(supabaseAdmin: any): Promise<number> {
  const { data } = await supabaseAdmin
    .from("app_settings").select("value").eq("key", "listing_view_multiplier").maybeSingle();
  const raw = (data as any)?.value;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 5;
}

/** Stats dos anúncios do próprio usuário (views já multiplicados). */
export const getMyListingStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ListingStat[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Email do usuário
    const { data: user } = await supabaseAdmin
      .from("users").select("email").eq("auth_user_id", context.userId).maybeSingle();
    const email = (user as any)?.email?.toLowerCase();
    if (!email) return [];

    const { data: listings } = await supabaseAdmin
      .from("external_listings")
      .select("wp_id, title, permalink")
      .eq("status", "publish")
      .filter("owner_email", "ilike", email);
    if (!listings?.length) return [];

    const ids = listings.map((l: any) => String(l.wp_id));
    return await buildStats(supabaseAdmin, listings as any, ids);
  });

/** (Admin) Stats globais de todos os anúncios com atividade. */
export const getAllListingStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ items: (ListingStat & { real_views: number; owner_email: string | null })[]; multiplier: number }> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const multiplier = await getMultiplier(supabaseAdmin);

    const { data: views } = await supabaseAdmin
      .from("listing_views").select("listing_id, view_count, last_viewed")
      .order("view_count", { ascending: false }).limit(200);
    const ids = (views || []).map((v: any) => v.listing_id);
    if (!ids.length) return { items: [], multiplier };

    const wpIds = ids.map(Number).filter((n) => Number.isFinite(n));
    const { data: listings } = await supabaseAdmin
      .from("external_listings").select("wp_id, title, permalink, owner_email").in("wp_id", wpIds);

    const { data: clicks } = await supabaseAdmin
      .from("listing_clicks").select("listing_id, click_type").in("listing_id", ids);

    const byListing = new Map<string, { total: number; by: Record<string, number> }>();
    for (const c of clicks || []) {
      const cur = byListing.get((c as any).listing_id) ?? { total: 0, by: {} };
      cur.total += 1;
      cur.by[(c as any).click_type] = (cur.by[(c as any).click_type] ?? 0) + 1;
      byListing.set((c as any).listing_id, cur);
    }
    const listingMap = new Map<string, any>();
    for (const l of listings || []) listingMap.set(String((l as any).wp_id), l);

    const items = (views || []).map((v: any) => {
      const l = listingMap.get(v.listing_id);
      const ck = byListing.get(v.listing_id) ?? { total: 0, by: {} };
      return {
        listing_id: v.listing_id,
        title: l?.title ?? null,
        permalink: l?.permalink ?? null,
        owner_email: l?.owner_email ?? null,
        real_views: v.view_count as number,
        views: (v.view_count as number) * multiplier,
        clicks: ck.total,
        clicks_by_type: ck.by,
        last_view_at: v.last_viewed as string,
      };
    });
    return { items, multiplier };
  });

export const getViewMultiplierAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return { multiplier: await getMultiplier(supabaseAdmin) };
  });

export const setViewMultiplierAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { multiplier: number }) => {
    const n = Math.floor(Number(d?.multiplier));
    if (!Number.isFinite(n) || n < 1 || n > 100) throw new Error("Multiplicador inválido (1-100)");
    return { multiplier: n };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("app_settings").upsert({
      key: "listing_view_multiplier",
      value: data.multiplier,
      updated_at: new Date().toISOString(),
      updated_by: context.userId,
    }, { onConflict: "key" });
    return { ok: true, multiplier: data.multiplier };
  });

async function buildStats(supabaseAdmin: any, listings: { wp_id: number; title: string | null; permalink: string | null }[], ids: string[]): Promise<ListingStat[]> {
  const multiplier = await getMultiplier(supabaseAdmin);

  const { data: views } = await supabaseAdmin
    .from("listing_views").select("listing_id, view_count, last_viewed").in("listing_id", ids);
  const { data: clicks } = await supabaseAdmin
    .from("listing_clicks").select("listing_id, click_type").in("listing_id", ids);

  const viewMap = new Map<string, { view_count: number; last_viewed: string }>();
  for (const v of views || []) viewMap.set((v as any).listing_id, v as any);
  const clickMap = new Map<string, { total: number; by: Record<string, number> }>();
  for (const c of clicks || []) {
    const cur = clickMap.get((c as any).listing_id) ?? { total: 0, by: {} };
    cur.total += 1;
    cur.by[(c as any).click_type] = (cur.by[(c as any).click_type] ?? 0) + 1;
    clickMap.set((c as any).listing_id, cur);
  }

  return listings.map((l) => {
    const key = String(l.wp_id);
    const v = viewMap.get(key);
    const ck = clickMap.get(key) ?? { total: 0, by: {} };
    return {
      listing_id: key,
      title: l.title,
      permalink: l.permalink,
      views: (v?.view_count ?? 0) * multiplier,
      clicks: ck.total,
      clicks_by_type: ck.by,
      last_view_at: v?.last_viewed ?? null,
    };
  });
}