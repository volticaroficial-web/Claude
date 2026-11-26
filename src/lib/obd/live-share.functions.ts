// Compartilhamento AO VIVO de leitura OBD.
// Cria tokens curtos (~128 bits) associados a user_vehicles do dono.
// A transmissão em si vai por Supabase Realtime broadcast (canal obd-live-<token>),
// então o servidor só cuida de emitir/validar/revogar tokens.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";

function publicSupabase() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
  );
}

function newToken(): string {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ─── Criar ─────────────────────────────────────────────────────────
const CreateInput = z.object({
  vehicleId: z.number().int().positive(),
  expiresInHours: z.number().int().min(1).max(72).default(4),
  note: z.string().max(200).optional().nullable(),
});

export const createObdLiveShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CreateInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: v, error: vErr } = await supabase
      .from("user_vehicles")
      .select("id, nickname, brand_text, model_text, user_id, users:user_id ( auth_user_id )")
      .eq("id", data.vehicleId)
      .maybeSingle();
    if (vErr) throw new Error(vErr.message);
    if (!v) throw new Error("Veículo não encontrado.");
    const ownerAuth = (v as { users?: { auth_user_id?: string } | null }).users?.auth_user_id;
    if (ownerAuth !== userId) throw new Error("Sem permissão para compartilhar este veículo.");

    const label =
      (v.nickname && v.nickname.trim()) ||
      [v.brand_text, v.model_text].filter(Boolean).join(" ").trim() ||
      `Veículo #${v.id}`;

    const token = newToken();
    const expiresAt = new Date(Date.now() + data.expiresInHours * 3600_000).toISOString();
    const { error } = await supabase.from("obd_live_shares").insert({
      token,
      owner_auth_id: userId,
      user_vehicle_id: data.vehicleId,
      vehicle_label: label,
      note: data.note ?? null,
      expires_at: expiresAt,
    });
    if (error) throw new Error(error.message);
    return { token, expiresAt, vehicleLabel: label };
  });

// ─── Revogar ────────────────────────────────────────────────────────
const RevokeInput = z.object({ token: z.string().min(16).max(64) });
export const revokeObdLiveShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RevokeInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("obd_live_shares")
      .update({ revoked_at: new Date().toISOString() })
      .eq("token", data.token)
      .eq("owner_auth_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// ─── Listar (por veículo) ──────────────────────────────────────────
const ListInput = z.object({ vehicleId: z.number().int().positive() });
export const listObdLiveShares = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("obd_live_shares")
      .select("token, vehicle_label, note, created_at, expires_at, revoked_at")
      .eq("user_vehicle_id", data.vehicleId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw new Error(error.message);
    const now = Date.now();
    return (rows ?? []).map((r) => ({
      ...r,
      active: !r.revoked_at && new Date(r.expires_at).getTime() > now,
    }));
  });

// ─── Meta público (sem auth) ───────────────────────────────────────
const MetaInput = z.object({ token: z.string().min(16).max(64) });
export type ObdLiveShareMeta = {
  found: boolean;
  active: boolean;
  vehicleLabel: string | null;
  note: string | null;
  createdAt: string | null;
  expiresAt: string | null;
  reason?: "not-found" | "revoked" | "expired";
};

export const getObdLiveShareMeta = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => MetaInput.parse(d))
  .handler(async ({ data }): Promise<ObdLiveShareMeta> => {
    const sb = publicSupabase();
    const { data: rows, error } = await sb.rpc("get_obd_live_share_meta", { _token: data.token });
    if (error) throw new Error(error.message);
    const row = Array.isArray(rows) ? rows[0] : rows;
    if (!row) return { found: false, active: false, vehicleLabel: null, note: null, createdAt: null, expiresAt: null, reason: "not-found" };
    const expired = new Date(row.expires_at).getTime() <= Date.now();
    return {
      found: true,
      active: !!row.active,
      vehicleLabel: row.vehicle_label ?? null,
      note: row.note ?? null,
      createdAt: row.created_at ?? null,
      expiresAt: row.expires_at ?? null,
      reason: !row.active ? (expired ? "expired" : "revoked") : undefined,
    };
  });