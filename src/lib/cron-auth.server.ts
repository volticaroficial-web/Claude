// Shared helper to authenticate internal cron/hook callers.
// The expected secret lives in Supabase Vault under name = 'internal_hook_secret'.
// pg_cron jobs and DB triggers include it as the `x-hook-secret` header.
export async function isAuthorizedHook(request: Request): Promise<boolean> {
  const provided =
    request.headers.get("x-hook-secret") ||
    request.headers.get("x-cron-secret") ||
    "";
  if (!provided) {
    // Backwards-compat: allow a static CRON_SECRET env if configured.
    const envSecret = process.env.CRON_SECRET;
    const auth = request.headers.get("authorization") || "";
    if (envSecret && auth === `Bearer ${envSecret}`) return true;
    return false;
  }
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("verify_internal_hook_secret", {
      _secret: provided,
    });
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

export function unauthorizedHookResponse(): Response {
  return new Response("unauthorized", { status: 401 });
}