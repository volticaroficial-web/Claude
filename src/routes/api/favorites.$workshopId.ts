import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/favorites/$workshopId")({
  server: {
    handlers: {
      DELETE: async ({ request, params }) => {
        const workshopId = Number(params.workshopId);
        const url = new URL(request.url);
        const sessionId = url.searchParams.get("sessionId");
        if (!Number.isFinite(workshopId) || !sessionId) return Response.json({ error: "Faltam parâmetros" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("favorites")
          .delete().eq("workshop_id", workshopId).eq("session_id", sessionId);
        return new Response(null, { status: 204 });
      },
    },
  },
});
