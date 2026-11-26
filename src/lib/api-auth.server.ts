import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function getAuthUserFromRequest(request: Request) {
  const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const sb = createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

export async function getAppUserId(request: Request): Promise<number | null> {
  const user = await getAuthUserFromRequest(request);
  if (!user) return null;
  const { data } = await supabaseAdmin
    .from("users")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (data?.id) return data.id as number;
  // Auto-create app user row if missing
  const { data: created } = await supabaseAdmin
    .from("users")
    .insert({
      auth_user_id: user.id,
      email: user.email ?? `${user.id}@unknown.local`,
      name: (user.user_metadata?.name as string) || (user.user_metadata?.full_name as string) || (user.email?.split("@")[0] ?? "Usuário"),
      email_verified: !!user.email_confirmed_at,
    })
    .select("id")
    .maybeSingle();
  return created?.id ?? null;
}
