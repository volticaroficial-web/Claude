// Link de afiliado do adaptador OBD2 (produto físico — venda fora do app,
// conforme regra 3.1.1 da Apple, que se aplica apenas a bens digitais).
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const URL_KEY = "obd_affiliate_url";
const LABEL_KEY = "obd_affiliate_label";

export const DEFAULT_AFFILIATE_URL = "https://meli.la/1NSfitD";
export const DEFAULT_AFFILIATE_LABEL = "Scanner OBD2 Bluetooth BLE recomendado";

export type AffiliateConfig = { url: string; label: string };

export type AffiliateClickRow = {
  id: string;
  email: string | null;
  source: string;
  product_key: string;
  user_agent: string | null;
  created_at: string;
};

export type AffiliateStats = {
  total: number;
  last7d: number;
  last30d: number;
  loggedIn: number;
  anonymous: number;
  bySource: { source: string; count: number }[];
  recent: AffiliateClickRow[];
};

function readString(raw: any, fallback: string): string {
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  if (raw && typeof raw === "object" && typeof raw.value === "string") return raw.value;
  return fallback;
}

async function isAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  return Boolean(data);
}

/** Configuração pública do link (usada nos cards de compra). */
export const getAffiliateConfig = createServerFn({ method: "GET" }).handler(
  async (): Promise<AffiliateConfig> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("app_settings")
      .select("key, value")
      .in("key", [URL_KEY, LABEL_KEY]);
    const map = new Map((data ?? []).map((r: any) => [r.key, r.value]));
    return {
      url: readString(map.get(URL_KEY), DEFAULT_AFFILIATE_URL),
      label: readString(map.get(LABEL_KEY), DEFAULT_AFFILIATE_LABEL),
    };
  },
);

/** Registro do clique. Funciona com ou sem sessão; e-mail só quando logado. */
export const logAffiliateClick = createServerFn({ method: "POST" })
  .inputValidator((input: { source?: string; productKey?: string; userAgent?: string | null }) => input)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cfg = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", URL_KEY)
      .maybeSingle();
    await supabaseAdmin.from("obd_affiliate_clicks").insert({
      source: String(data.source ?? "unknown").slice(0, 40),
      product_key: String(data.productKey ?? "default").slice(0, 40),
      target_url: readString((cfg.data as any)?.value, DEFAULT_AFFILIATE_URL),
      user_agent: data.userAgent ? String(data.userAgent).slice(0, 300) : null,
    });
    return { ok: true };
  });

/** Igual ao anterior, mas grava o e-mail da sessão (resolvido no servidor). */
export const logAffiliateClickAuth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { source?: string; productKey?: string; userAgent?: string | null }) => input)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: u } = await supabaseAdmin
      .from("users")
      .select("email")
      .eq("auth_user_id", context.userId)
      .maybeSingle();
    await supabaseAdmin.from("obd_affiliate_clicks").insert({
      auth_user_id: context.userId,
      email: (u as any)?.email ? String((u as any).email).toLowerCase() : null,
      source: String(data.source ?? "unknown").slice(0, 40),
      product_key: String(data.productKey ?? "default").slice(0, 40),
      user_agent: data.userAgent ? String(data.userAgent).slice(0, 300) : null,
    });
    return { ok: true };
  });

/** Painel Adm: estatísticas de cliques. */
export const getAffiliateStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AffiliateStats & { config: AffiliateConfig }> => {
    if (!(await isAdmin(context))) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: rows } = await supabaseAdmin
      .from("obd_affiliate_clicks")
      .select("id, email, source, product_key, user_agent, created_at")
      .order("created_at", { ascending: false })
      .limit(2000);

    const list = (rows ?? []) as AffiliateClickRow[];
    const now = Date.now();
    const within = (d: number) =>
      list.filter((r) => now - new Date(r.created_at).getTime() <= d * 86400000).length;

    const bySourceMap = new Map<string, number>();
    for (const r of list) bySourceMap.set(r.source, (bySourceMap.get(r.source) ?? 0) + 1);

    const { data: cfgRows } = await supabaseAdmin
      .from("app_settings")
      .select("key, value")
      .in("key", [URL_KEY, LABEL_KEY]);
    const map = new Map((cfgRows ?? []).map((r: any) => [r.key, r.value]));

    return {
      total: list.length,
      last7d: within(7),
      last30d: within(30),
      loggedIn: list.filter((r) => r.email).length,
      anonymous: list.filter((r) => !r.email).length,
      bySource: [...bySourceMap.entries()]
        .map(([source, count]) => ({ source, count }))
        .sort((a, b) => b.count - a.count),
      recent: list.slice(0, 200),
      config: {
        url: readString(map.get(URL_KEY), DEFAULT_AFFILIATE_URL),
        label: readString(map.get(LABEL_KEY), DEFAULT_AFFILIATE_LABEL),
      },
    };
  });

/** Painel Adm: atualizar link e nome do produto. */
export const setAffiliateConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { url: string; label: string }) => input)
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context))) throw new Error("Forbidden");
    const url = String(data.url ?? "").trim();
    if (!/^https?:\/\//i.test(url)) throw new Error("Link inválido");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("app_settings")
      .upsert([
        { key: URL_KEY, value: url as any },
        { key: LABEL_KEY, value: String(data.label ?? "").trim() as any },
      ], { onConflict: "key" });
    return { ok: true };
  });
