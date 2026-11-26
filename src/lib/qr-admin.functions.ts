/**
 * Admin server functions for the QR tracking system.
 * - clearQrTestData: limpa scans + conversões (opcionalmente filtrado por campanha)
 *
 * Restritas a admins (has_role).
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

type Ctx = { supabase: any; userId: string };

async function assertAdmin(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Forbidden");
}

const ClearSchema = z.object({
  campaignId: z.number().int().positive().nullable().optional(),
});

export const clearQrTestData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ClearSchema.parse(d ?? {}))
  .handler(async ({ data, context }: { data: z.infer<typeof ClearSchema>; context: Ctx }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const cid = data.campaignId ?? null;

    // Conversões primeiro (FK pode referenciar scan_id)
    const convQ = cid
      ? supabaseAdmin.from("qr_scan_conversions").delete().eq("campaign_id", cid)
      : supabaseAdmin.from("qr_scan_conversions").delete().gte("id", 0);
    const convRes = await convQ;
    if (convRes.error) throw new Error(convRes.error.message);

    const scanQ = cid
      ? supabaseAdmin.from("qr_scans").delete().eq("campaign_id", cid)
      : supabaseAdmin.from("qr_scans").delete().gte("id", 0);
    const scanRes = await scanQ;
    if (scanRes.error) throw new Error(scanRes.error.message);

    return { ok: true };
  });
