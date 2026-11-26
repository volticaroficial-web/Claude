import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type DraftKind = "workshop" | "service" | "posto";

function mapDraft(r: any) {
  return {
    id: r.id as string,
    kind: r.kind as DraftKind,
    step: r.step as string | null,
    payload: (r.payload ?? {}) as Record<string, any>,
    displayName: r.display_name as string | null,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

export const listMyDrafts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("ad_drafts")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapDraft);
  });

export const getDraft = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("ad_drafts").select("*").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    return row ? mapDraft(row) : null;
  });

export const saveDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id?: string; kind: DraftKind; step?: string; payload: Record<string, any>; displayName?: string }) => i)
  .handler(async ({ data, context }) => {
    const userId = context.userId;
    if (data.id) {
      const { data: row, error } = await context.supabase
        .from("ad_drafts")
        .update({ step: data.step ?? null, payload: data.payload, display_name: data.displayName ?? null })
        .eq("id", data.id).eq("user_id", userId)
        .select("*").single();
      if (error) throw new Error(error.message);
      return mapDraft(row);
    }
    const { data: row, error } = await context.supabase
      .from("ad_drafts")
      .insert({ user_id: userId, kind: data.kind, step: data.step ?? null, payload: data.payload, display_name: data.displayName ?? null })
      .select("*").single();
    if (error) throw new Error(error.message);
    return mapDraft(row);
  });

export const deleteDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("ad_drafts").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
