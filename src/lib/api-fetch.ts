// Authenticated fetch helper.
// Reads the current Supabase session and adds the Authorization bearer header.
import { supabase } from "@/integrations/supabase/client";

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  let headers = new Headers(init.headers as HeadersInit | undefined);
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  } catch {
    // best-effort; unauthenticated callers fall through
  }
  return fetch(input, { ...init, headers });
}
