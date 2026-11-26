import { createFileRoute } from "@tanstack/react-router";

// Proxies a private Supabase Storage object via service role so the browser
// can render it without exchanging signed URLs. Paths come in shaped like
// `<bucket>/<rest-of-path>` (the splat preserves the slashes).
export const Route = createFileRoute("/api/files/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const splat = (params as any)._splat as string | undefined;
        if (!splat) return new Response("Not found", { status: 404 });
        const [bucket, ...rest] = splat.split("/");
        const key = rest.join("/");
        if (!bucket || !key) return new Response("Not found", { status: 404 });

        // Restrict to buckets that are safe to proxy without per-file ACL.
        // Sensitive buckets (e.g. quote-photos) must be served via signed URLs.
        const ALLOWED_BUCKETS = new Set(["community", "workshops", "vehicle-images"]);
        if (!ALLOWED_BUCKETS.has(bucket)) return new Response("Not found", { status: 404 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage.from(bucket).download(key);
        if (error || !data) return new Response("Not found", { status: 404 });

        return new Response(data, {
          status: 200,
          headers: {
            "Content-Type": data.type || "application/octet-stream",
            "Cache-Control": "public, max-age=86400",
          },
        });
      },
    },
  },
});
