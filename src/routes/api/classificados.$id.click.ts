import { createFileRoute } from "@tanstack/react-router";

const ALLOWED = new Set(["whatsapp", "contact", "external", "phone", "obd_request"]);

export const Route = createFileRoute("/api/classificados/$id/click")({
  server: {
    handlers: {
      POST: async ({ params, request }) => {
        try {
          const body = (await request.json().catch(() => ({}))) as { type?: string };
          const type = String(body.type || "").toLowerCase();
          if (!ALLOWED.has(type)) return new Response("invalid type", { status: 400 });
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await supabaseAdmin.from("listing_clicks").insert({
            listing_id: String(params.id),
            click_type: type,
          });
        } catch {}
        return new Response(null, { status: 204 });
      },
    },
  },
});