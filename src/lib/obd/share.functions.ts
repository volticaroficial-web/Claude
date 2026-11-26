// Compartilhamento read-only de sessão OBD com terceiros (oficina, suporte).
//
// • createObdSessionShare / revokeObdSessionShare — exigem auth (dono da sessão).
// • getObdSharedSession — público (anon). Lê via cliente publishable + RLS
//   pública configurada na migration que só libera linhas com share_token
//   válido (e não expirado). Não usa service-role para evitar bypass de RLS.
//
// Dados retornados são SEMPRE reais (vindos de obd_sessions/obd_samples). Não
// há mock, demo nem placeholders. Se a sessão não existir ou o link estiver
// expirado/revogado, retorna { found: false }.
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
  // 32 hex chars (~128 bits). Suficiente para link não enumerável.
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ─── Criar link ────────────────────────────────────────────────────
const CreateInput = z.object({
  sessionId: z.number().int().positive(),
  expiresInDays: z.number().int().min(1).max(60).default(14),
});

export const createObdSessionShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CreateInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const token = newToken();
    const expiresAt = new Date(Date.now() + data.expiresInDays * 86400_000).toISOString();
    const { error } = await supabase
      .from("obd_sessions")
      .update({ share_token: token, share_expires_at: expiresAt })
      .eq("id", data.sessionId);
    if (error) throw new Error(error.message);
    return { token, expiresAt };
  });

// ─── Revogar link ──────────────────────────────────────────────────
const RevokeInput = z.object({ sessionId: z.number().int().positive() });

export const revokeObdSessionShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RevokeInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("obd_sessions")
      .update({ share_token: null, share_expires_at: null })
      .eq("id", data.sessionId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// ─── Leitura pública por token ─────────────────────────────────────
const ReadInput = z.object({
  token: z.string().min(16).max(128),
  pids: z.array(z.string().min(2).max(16)).max(20).optional(),
  maxPointsPerPid: z.number().int().min(20).max(1000).default(400),
});

export type SharedObdSessionPayload = {
  found: boolean;
  reason?: "not-found" | "expired";
  session?: {
    id: number;
    startedAt: string;
    endedAt: string | null;
    protocol: string | null;
    vin: string | null;
    dtcs: string[];
    summary: Record<string, string | number | boolean | null>;
  };
  series?: Record<string, { ts: number; value: number }[]>;
  totalSamples?: number;
};

const DEFAULT_PIDS = ["010C", "010D", "0105", "0104", "0142", "010F", "0111", "012F", "015B"];

export const getObdSharedSession = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ReadInput.parse(d))
  .handler(async ({ data }): Promise<SharedObdSessionPayload> => {
    const sb = publicSupabase();
    // Acesso via RPC SECURITY DEFINER que exige o token específico.
    // A tabela obd_sessions não é mais publicamente legível por RLS.
    const { data: rows, error } = await sb.rpc("get_shared_obd_session", { _token: data.token });
    if (error) throw new Error(error.message);
    const row = Array.isArray(rows) ? rows[0] : rows;
    if (!row) return { found: false, reason: "not-found" };
    if (row.share_expires_at && new Date(row.share_expires_at).getTime() < Date.now()) {
      return { found: false, reason: "expired" };
    }

    const pids = (data.pids ?? DEFAULT_PIDS).map((p) => p.toUpperCase());
    const series: Record<string, { ts: number; value: number }[]> = {};
    let totalSamples = 0;
    for (const pid of pids) {
      const { data: sampleRows } = await sb.rpc("get_shared_obd_samples", {
        _token: data.token,
        _pid: pid,
        _limit: data.maxPointsPerPid,
      });
      const points = (sampleRows ?? [])
        .map((r: { ts: string | number | Date; value_num: number | string | null }) => ({
          ts: new Date(String(r.ts)).getTime(),
          value: Number(r.value_num),
        }))
        .filter((p: { ts: number; value: number }) => Number.isFinite(p.ts) && Number.isFinite(p.value));
      if (points.length > 0) {
        series[pid] = points;
        totalSamples += points.length;
      }
    }

    return {
      found: true,
      session: {
        id: Number(row.id),
        startedAt: String(row.started_at),
        endedAt: row.ended_at ? String(row.ended_at) : null,
        protocol: row.protocol ?? null,
        vin: row.vin ?? null,
        dtcs: Array.isArray(row.dtcs) ? (row.dtcs as string[]) : [],
        summary: (row.summary ?? {}) as Record<string, string | number | boolean | null>,
      },
      series,
      totalSamples,
    };
  });
