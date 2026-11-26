import { createFileRoute } from "@tanstack/react-router";
import { randomUUID } from "crypto";

export const Route = createFileRoute("/api/garage/vehicles/$id/generate-passport")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const { getGarageContext } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;
        const token = ctx.vehicle!.share_token || randomUUID().replace(/-/g, "");
        const { data, error } = await ctx.supabaseAdmin
          .from("user_vehicles")
          .update({ share_token: token, updated_at: new Date().toISOString() })
          .eq("id", vehicleId)
          .select("share_token")
          .maybeSingle();
        if (error || !data?.share_token) return Response.json({ error: error?.message || "Falha ao gerar passaporte" }, { status: 500 });
        return Response.json({ shareToken: data.share_token });
      },
    },
  },
});