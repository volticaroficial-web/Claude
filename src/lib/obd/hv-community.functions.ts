// Server fns para opt-in de fórmulas HV "community" e relato de leituras erradas.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const VehicleIdSchema = z.object({ vehicleId: z.number().int().positive() });

export const getHvSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => VehicleIdSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("obd_user_hv_settings")
      .select("opt_in_community, opted_in_at")
      .eq("user_vehicle_id", data.vehicleId)
      .maybeSingle();
    if (error) throw error;
    return { optIn: !!row?.opt_in_community, optedInAt: row?.opted_in_at ?? null };
  });

const SetOptInSchema = VehicleIdSchema.extend({ optIn: z.boolean() });

export const setHvOptIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SetOptInSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("obd_user_hv_settings")
      .upsert(
        {
          user_vehicle_id: data.vehicleId,
          opt_in_community: data.optIn,
          opted_in_at: data.optIn ? new Date().toISOString() : null,
        },
        { onConflict: "user_vehicle_id" },
      );
    if (error) throw error;
    return { ok: true };
  });

const FeedbackSchema = VehicleIdSchema.extend({
  brand: z.string().max(60).nullable().optional(),
  cmd: z.string().min(2).max(20),
  label: z.string().min(1).max(120),
  unit: z.string().max(20).nullable().optional(),
  reportedValue: z.number().finite().nullable().optional(),
  expectedValue: z.number().finite().nullable().optional(),
  tier: z.enum(["official", "community"]),
  note: z.string().max(500).nullable().optional(),
});

export const reportHvReading = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => FeedbackSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("obd_hv_feedback").insert({
      user_vehicle_id: data.vehicleId,
      brand: data.brand ?? null,
      cmd: data.cmd,
      label: data.label,
      unit: data.unit ?? null,
      reported_value: data.reportedValue ?? null,
      expected_value: data.expectedValue ?? null,
      tier: data.tier,
      note: data.note ?? null,
    });
    if (error) throw error;
    return { ok: true };
  });
