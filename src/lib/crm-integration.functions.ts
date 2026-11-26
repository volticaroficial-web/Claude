import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type CrmIntegration = {
  enabled: boolean;
  lead_email: string | null;
  provider_hint: string | null;
  created_at: string | null;
  updated_at: string | null;
  updated_by_admin: string | null;
};

export type CrmLogRow = {
  id: number;
  listing_id: number | null;
  listing_message_id: number | null;
  recipient_email: string;
  buyer_email: string | null;
  status: string;
  error: string | null;
  subject: string | null;
  created_at: string;
};

export type CrmStats = {
  total_sent: number;
  total_failed: number;
  last_sent_at: string | null;
};

function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export const getMyCrmIntegration = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const uid = context.userId;
    const { data: integ } = await context.supabase
      .from("user_crm_integrations")
      .select("enabled, lead_email, provider_hint, created_at, updated_at, updated_by_admin")
      .eq("user_id", uid)
      .maybeSingle();

    const { data: log } = await context.supabase
      .from("crm_lead_log")
      .select("status, created_at")
      .eq("user_id", uid)
      .order("created_at", { ascending: false })
      .limit(500);

    const rows = log ?? [];
    const stats: CrmStats = {
      total_sent: rows.filter((r) => r.status === "sent").length,
      total_failed: rows.filter((r) => r.status === "failed").length,
      last_sent_at:
        rows.find((r) => r.status === "sent")?.created_at ?? null,
    };

    return {
      integration: (integ as CrmIntegration | null) ?? null,
      stats,
    };
  });

export const updateMyCrmIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { enabled: boolean; lead_email?: string | null; provider_hint?: string | null }) => d)
  .handler(async ({ data, context }) => {
    const uid = context.userId;
    const email = (data.lead_email || "").trim() || null;
    if (data.enabled && (!email || !isValidEmail(email))) {
      throw new Error("Informe um e-mail de captação válido para ativar a integração.");
    }
    if (email && !isValidEmail(email)) {
      throw new Error("O e-mail informado não é válido.");
    }

    const payload = {
      user_id: uid,
      enabled: !!data.enabled,
      lead_email: email,
      provider_hint: (data.provider_hint || "").trim() || null,
      updated_by_admin: null,
      updated_at: new Date().toISOString(),
    };

    const { error } = await context.supabase
      .from("user_crm_integrations")
      .upsert(payload, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const sendCrmTestEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { dispatchCrmTestEmail } = await import("./crm-lead-dispatch.server");
    const res = await dispatchCrmTestEmail(context.supabase, context.userId, false);
    if (!res.ok) throw new Error(res.error || "Falha ao enviar e-mail de teste.");
    return res;
  });

export const getMyCrmLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { limit?: number }) => d)
  .handler(async ({ data, context }) => {
    const limit = Math.min(Math.max(data?.limit ?? 20, 1), 100);
    const { data: rows, error } = await context.supabase
      .from("crm_lead_log")
      .select("id, listing_id, listing_message_id, recipient_email, buyer_email, status, error, subject, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return { items: (rows ?? []) as CrmLogRow[] };
  });