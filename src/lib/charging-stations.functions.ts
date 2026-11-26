import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getStationStats = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ stationId: z.number() }).parse(data))
  .handler(async ({ data }) => {
    const SUPABASE_URL = process.env['SUPABASE_URL']!;
    const SUPABASE_PUBLISHABLE_KEY = process.env['SUPABASE_PUBLISHABLE_KEY']!;
    
    // Public fetch for stats (no auth required)
    const res = await fetch(`${SUPABASE_URL}/rest/v1/charging_station_checkins?select=id,checkin_type,power_observed_kw,comment,rating,created_at,profiles(full_name,avatar_url)&station_id=eq.${data.stationId}&order=created_at.desc&limit=10`, {
      headers: {
        'apikey': SUPABASE_PUBLISHABLE_KEY,
        'Authorization': `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
      }
    });
    
    const checkins = await res.json();

    const priceRes = await fetch(`${SUPABASE_URL}/rest/v1/charging_station_price_history?station_id=eq.${data.stationId}&order=created_at.desc&limit=5`, {
      headers: {
        'apikey': SUPABASE_PUBLISHABLE_KEY,
        'Authorization': `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
      }
    });
    const priceHistory = await priceRes.json();

    return {
      checkins: (checkins as any[]) || [],
      priceHistory: (priceHistory as any[]) || [],
    };
  });

export const submitCheckin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({
    stationId: z.number(),
    type: z.enum(['success', 'occupied', 'failed', 'restricted']),
    powerKw: z.number().optional(),
    rating: z.number().optional(),
    comment: z.string().optional(),
    photoUrl: z.string().optional(),
  }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { error } = await supabase
      .from("charging_station_checkins" as any)
      .insert({
        station_id: data.stationId,
        user_id: userId,
        checkin_type: data.type,
        power_observed_kw: data.powerKw,
        rating: data.rating,
        comment: data.comment,
        photo_url: data.photoUrl,
      });

    if (error) throw error;
    return { success: true };
  });

export const submitPriceUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({
    stationId: z.number(),
    priceType: z.string(),
    pricePerKwh: z.number().optional().nullable(),
    pricePerHour: z.number().optional().nullable(),
  }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { error } = await supabase
      .from("charging_station_price_history" as any)
      .insert({
        station_id: data.stationId,
        user_id: userId,
        price_type: data.priceType,
        price_per_kwh: data.pricePerKwh,
        price_per_hour: data.pricePerHour,
      });

    if (error) throw error;
    return { success: true };
  });
