import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/$id/track-click")({
  server: {
    handlers: {
      POST: async ({ params }) => {
        const id = Number(params.id);
        if (!Number.isFinite(id)) return Response.json({ ok: false }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: w } = await supabaseAdmin.from("workshops").select("whatsapp_click_count").eq("id", id).maybeSingle();
        if (w) {
          await supabaseAdmin.from("workshops").update({ whatsapp_click_count: (w as any).whatsapp_click_count + 1 }).eq("id", id);
        }
        return Response.json({ ok: true });
      },
    },
  },
});
