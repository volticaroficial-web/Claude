// Server functions para preferências de layout e alertas configuráveis da OBD.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// ─── Preferências de layout ─────────────────────────────────────────

const PrefsInput = z.object({ vehicleId: z.number() });

export type ObdPreferences = {
  overview_cards: string[];
  dashboard_cards: string[];
  preferences_json: string;
};

export const getObdPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => PrefsInput.parse(d))
  .handler(async ({ data, context }): Promise<ObdPreferences | null> => {
    const { supabase, userId } = context;
    const { data: row } = await supabase
      .from("obd_user_preferences")
      .select("overview_cards, dashboard_cards, preferences")
      .eq("user_id", userId)
      .eq("vehicle_id", data.vehicleId)
      .maybeSingle();
    if (!row) return null;
    return {
      overview_cards: (row.overview_cards as string[]) ?? [],
      dashboard_cards: (row.dashboard_cards as string[]) ?? [],
      preferences_json: JSON.stringify(row.preferences ?? {}),
    };
  });

const SavePrefsInput = z.object({
  vehicleId: z.number(),
  overview_cards: z.array(z.string()).optional(),
  dashboard_cards: z.array(z.string()).optional(),
  preferences_json: z.string().optional(),
});

export const saveObdPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SavePrefsInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const payload: {
      user_id: string;
      vehicle_id: number;
      overview_cards?: string[];
      dashboard_cards?: string[];
      preferences?: Record<string, unknown>;
    } = { user_id: userId, vehicle_id: data.vehicleId };
    if (data.overview_cards) payload.overview_cards = data.overview_cards;
    if (data.dashboard_cards) payload.dashboard_cards = data.dashboard_cards;
    if (data.preferences_json) {
      try { payload.preferences = JSON.parse(data.preferences_json); } catch { /* ignore */ }
    }
    const { error } = await supabase
      .from("obd_user_preferences")
      .upsert(payload as never, { onConflict: "user_id,vehicle_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─── Mostradores customizados (página /obd/mostradores) ─────────────

export type CustomGaugeStyle =
  | "big-number" | "analog" | "bar-h" | "bar-v"
  | "sparkline" | "area" | "donut" | "led-bar";

export type CustomGauge = {
  id: string;
  metricKey: string;
  style: CustomGaugeStyle;
  size: "1x1" | "2x1" | "2x2";
  title?: string;
};

const GaugeSchema = z.object({
  id: z.string(),
  metricKey: z.string(),
  style: z.enum(["big-number", "analog", "bar-h", "bar-v", "sparkline", "area", "donut", "led-bar"]),
  size: z.enum(["1x1", "2x1", "2x2"]).default("1x1"),
  title: z.string().optional(),
});

export const getCustomGauges = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => PrefsInput.parse(d))
  .handler(async ({ data, context }): Promise<CustomGauge[]> => {
    const { supabase, userId } = context;
    const { data: row } = await supabase
      .from("obd_user_preferences")
      .select("preferences")
      .eq("user_id", userId)
      .eq("vehicle_id", data.vehicleId)
      .maybeSingle();
    const prefs = (row?.preferences ?? {}) as Record<string, unknown>;
    const arr = Array.isArray(prefs.custom_gauges) ? prefs.custom_gauges : [];
    return arr.filter((g): g is CustomGauge => {
      const r = GaugeSchema.safeParse(g);
      return r.success;
    });
  });

const SaveGaugesInput = z.object({
  vehicleId: z.number(),
  gauges: z.array(GaugeSchema),
});

export const saveCustomGauges = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SaveGaugesInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabase
      .from("obd_user_preferences")
      .select("preferences")
      .eq("user_id", userId)
      .eq("vehicle_id", data.vehicleId)
      .maybeSingle();
    const prefs = ((row?.preferences ?? {}) as Record<string, unknown>);
    prefs.custom_gauges = data.gauges;
    const { error } = await supabase
      .from("obd_user_preferences")
      .upsert(
        { user_id: userId, vehicle_id: data.vehicleId, preferences: prefs } as never,
        { onConflict: "user_id,vehicle_id" }
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─── Alertas ────────────────────────────────────────────────────────

const ListAlertsInput = z.object({ vehicleId: z.number() });

export type ObdAlertRule = {
  id: string;
  vehicle_id: number;
  metric: string;
  label: string;
  operator: "gt" | "lt" | "gte" | "lte" | "eq";
  threshold: number;
  unit: string | null;
  enabled: boolean;
  notify_push: boolean;
  audible: boolean;
  sound_type: "beep" | "siren" | "voice";
  cooldown_minutes: number;
  last_triggered_at: string | null;
  created_at: string;
};

export const listObdAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListAlertsInput.parse(d))
  .handler(async ({ data, context }): Promise<ObdAlertRule[]> => {
    const { supabase, userId } = context;
    const { data: rows, error } = await supabase
      .from("obd_alerts")
      .select("*")
      .eq("user_id", userId)
      .eq("vehicle_id", data.vehicleId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (rows ?? []) as unknown as ObdAlertRule[];
  });

const UpsertAlertInput = z.object({
  id: z.string().optional(),
  vehicleId: z.number(),
  metric: z.string(),
  label: z.string(),
  operator: z.enum(["gt", "lt", "gte", "lte", "eq"]),
  threshold: z.number(),
  unit: z.string().nullable().optional(),
  enabled: z.boolean().default(true),
  notify_push: z.boolean().default(true),
  audible: z.boolean().default(false),
  sound_type: z.enum(["beep", "siren", "voice"]).default("beep"),
  cooldown_minutes: z.number().min(1).max(1440).default(30),
});

export const upsertObdAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => UpsertAlertInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const row = {
      user_id: userId,
      vehicle_id: data.vehicleId,
      metric: data.metric,
      label: data.label,
      operator: data.operator,
      threshold: data.threshold,
      unit: data.unit ?? null,
      enabled: data.enabled,
      notify_push: data.notify_push,
      audible: data.audible,
      sound_type: data.sound_type,
      cooldown_minutes: data.cooldown_minutes,
    };
    if (data.id) {
      const { error } = await supabase
        .from("obd_alerts")
        .update(row)
        .eq("id", data.id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
      return { ok: true, id: data.id };
    }
    const { data: ins, error } = await supabase
      .from("obd_alerts")
      .insert(row)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { ok: true, id: ins.id };
  });

const DeleteAlertInput = z.object({ id: z.string() });
export const deleteObdAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => DeleteAlertInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("obd_alerts")
      .delete()
      .eq("id", data.id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const ListEventsInput = z.object({ vehicleId: z.number(), limit: z.number().default(20) });
export const listAlertEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListEventsInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: rows, error } = await supabase
      .from("obd_alert_events")
      .select("id, alert_id, metric, value, threshold, acknowledged, created_at")
      .eq("user_id", userId)
      .eq("vehicle_id", data.vehicleId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

// ─── Avaliação de alertas (chamada quando há novos valores) ─────────

const EvalInput = z.object({
  vehicleId: z.number(),
  metrics: z.record(z.string(), z.number()),
});

function compare(op: string, value: number, threshold: number): boolean {
  switch (op) {
    case "gt": return value > threshold;
    case "lt": return value < threshold;
    case "gte": return value >= threshold;
    case "lte": return value <= threshold;
    case "eq": return Math.abs(value - threshold) < 1e-6;
    default: return false;
  }
}

export const evaluateAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => EvalInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: rules } = await supabase
      .from("obd_alerts")
      .select("*")
      .eq("user_id", userId)
      .eq("vehicle_id", data.vehicleId)
      .eq("enabled", true);
    if (!rules || rules.length === 0) return { fired: 0 };

    const now = Date.now();
    let fired = 0;
    for (const r of rules as unknown as ObdAlertRule[]) {
      const value = data.metrics[r.metric];
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      const triggered = compare(r.operator, value, Number(r.threshold));
      if (!triggered) continue;
      // Cooldown
      if (r.last_triggered_at) {
        const last = new Date(r.last_triggered_at).getTime();
        if (now - last < r.cooldown_minutes * 60_000) continue;
      }
      // Registra evento
      await supabase.from("obd_alert_events").insert({
        alert_id: r.id, user_id: userId, vehicle_id: data.vehicleId,
        metric: r.metric, value, threshold: r.threshold,
      });
      await supabase.from("obd_alerts").update({ last_triggered_at: new Date().toISOString() }).eq("id", r.id);

      // Notificação in-app (sininho) + push nativo (best-effort)
      if (r.notify_push) {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { notifyUserPush } = await import("@/lib/notify-push.server");
          await notifyUserPush(supabaseAdmin, {
            user_id: userId,
            type: "obd_alert",
            title: `⚠️ Alerta: ${r.label}`,
            body: `${r.metric.toUpperCase()} = ${value}${r.unit ?? ""} (${r.operator} ${r.threshold})`,
            link: `/garagem/veiculo/${data.vehicleId}/obd/alertas`,
          });
        } catch { /* push é best-effort — não bloqueia avaliação */ }
      }
      fired++;
    }
    return { fired };
  });

