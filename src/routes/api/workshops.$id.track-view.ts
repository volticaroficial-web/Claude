import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/$id/track-view")({
  server: {
    handlers: {
      POST: async ({ params }) => {
        const id = Number(params.id);
        if (!Number.isFinite(id)) return Response.json({ ok: false }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // Atomic-ish increment using rpc fallback
        const { data: w } = await supabaseAdmin.from("workshops").select("view_count").eq("id", id).maybeSingle();
        if (w) {
          await supabaseAdmin.from("workshops").update({ view_count: (w as any).view_count + 1 }).eq("id", id);
        }
        return Response.json({ ok: true });
      },
    },
  },
});
