import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { compileFormula } from "@/lib/obd/formula-eval";

// =============================================================================
// CRUD de PIDs Mode 22 customizados pelo usuário.
// Toda escrita revalida formato/fórmula antes de chegar ao banco (defesa em
// profundidade — o CHECK do schema já bloqueia, mas validar aqui dá mensagem
// de erro legível e protege contra payloads alterados client-side).
// =============================================================================

const commandSchema = z.string().regex(/^22[0-9A-F]{4}$/, "Comando deve ser 22 seguido de 4 hex (ex: 221101).");
const formulaSchema = z.string().min(1).max(80).regex(/^[A-H0-9.+\-*/() ]+$/, "Fórmula com caracteres inválidos.");

const upsertSchema = z.object({
  id: z.string().uuid().optional(),
  vehicle_id: z.number().int().positive().nullable().optional(),
  name: z.string().trim().min(1).max(60),
  command: commandSchema.transform((s) => s.toUpperCase()),
  formula_expr: formulaSchema,
  unit: z.string().max(16).default(""),
  range_min: z.number().finite(),
  range_max: z.number().finite(),
  bytes_expected: z.number().int().min(1).max(16).default(4),
  active: z.boolean().default(true),
  source_note: z.string().max(200).optional().nullable(),
}).refine((v) => v.range_max > v.range_min, { message: "range_max precisa ser maior que range_min." });

export const listCustomPids = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { vehicleId?: number | null }) => data ?? {})
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("obd_custom_pids")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (data?.vehicleId != null) q = q.or(`vehicle_id.is.null,vehicle_id.eq.${data.vehicleId}`);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { items: rows ?? [] };
  });

export const upsertCustomPid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => upsertSchema.parse(d))
  .handler(async ({ data, context }) => {
    // Compila a fórmula para garantir que o parser local também a aceita —
    // sem isso o app salvaria fórmulas válidas no regex mas não-parsáveis.
    const compiled = compileFormula(data.formula_expr);
    if (!compiled.ok) throw new Error(`Fórmula inválida: ${compiled.error}`);

    const payload = {
      user_id: context.userId,
      vehicle_id: data.vehicle_id ?? null,
      name: data.name,
      command: data.command,
      formula_expr: data.formula_expr,
      unit: data.unit ?? "",
      range_min: data.range_min,
      range_max: data.range_max,
      bytes_expected: data.bytes_expected,
      active: data.active,
      source_note: data.source_note ?? null,
    };

    if (data.id) {
      const { data: row, error } = await context.supabase
        .from("obd_custom_pids")
        .update(payload)
        .eq("id", data.id)
        .eq("user_id", context.userId)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return { item: row };
    }
    const { data: row, error } = await context.supabase
      .from("obd_custom_pids")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { item: row };
  });

export const deleteCustomPid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("obd_custom_pids")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleCustomPid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; active: boolean }) =>
    z.object({ id: z.string().uuid(), active: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("obd_custom_pids")
      .update({ active: data.active })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
