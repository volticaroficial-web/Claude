import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/chat/unread")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const authUser = await getAuthUserFromRequest(request);
        if (!authUser?.id) return Response.json({ unread: 0, count: 0 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { count } = await supabaseAdmin
          .from("user_notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", authUser.id)
          .eq("read", false)
          .in("type", ["listing_message", "listing_reply", "chat_message"]);

        const total = count ?? 0;
        return Response.json({ unread: total, count: total });
      },
    },
  },
});
