// Server functions para layouts do cockpit OBD (tabela obd_layouts).
// Sempre exige login (requireSupabaseAuth). RLS no banco garante que o
// usuário só lê/escreve os próprios layouts.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ObdLayoutData = {
  hero: string;
  cells: string[];
  /** IDs que o usuário escondeu manualmente — para o picker re-oferecer. */
  hidden?: string[];
};

export const getObdLayout = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { vehicleId: number }) => {
    if (!Number.isFinite(input.vehicleId)) throw new Error("vehicleId inválido");
    return input;
  })
  .handler(async ({ data, context }): Promise<ObdLayoutData | null> => {
    const { data: row, error } = await context.supabase
      .from("obd_layouts")
      .select("layout")
      .eq("user_id", context.userId)
      .eq("vehicle_id", data.vehicleId)
      .maybeSingle();
    if (error) {
      console.error("[getObdLayout]", error);
      return null;
    }
    const layout = row?.layout as ObdLayoutData | null;
    if (!layout || typeof layout !== "object" || !layout.hero || !Array.isArray(layout.cells)) return null;
    return layout;
  });

export const saveObdLayout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { vehicleId: number; layout: ObdLayoutData }) => {
    if (!Number.isFinite(input.vehicleId)) throw new Error("vehicleId inválido");
    if (!input.layout || typeof input.layout.hero !== "string" || !Array.isArray(input.layout.cells)) {
      throw new Error("layout inválido");
    }
    // Limpeza defensiva
    const layout: ObdLayoutData = {
      hero: String(input.layout.hero).slice(0, 32),
      cells: input.layout.cells.slice(0, 24).map((c) => String(c).slice(0, 32)),
      hidden: (input.layout.hidden ?? []).slice(0, 32).map((c) => String(c).slice(0, 32)),
    };
    return { vehicleId: input.vehicleId, layout };
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("obd_layouts")
      .upsert(
        { user_id: context.userId, vehicle_id: data.vehicleId, layout: data.layout },
        { onConflict: "user_id,vehicle_id" },
      );
    if (error) {
      console.error("[saveObdLayout]", error);
      throw new Error("Falha ao salvar layout.");
    }
    return { ok: true };
  });
