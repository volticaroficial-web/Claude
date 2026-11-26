import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/garage/vehicles/$id/revoke-passport")({
  server: {
    handlers: {
      DELETE: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const { getGarageContext } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;
        const { error } = await ctx.supabaseAdmin.from("user_vehicles").update({ share_token: null, updated_at: new Date().toISOString() }).eq("id", vehicleId);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return new Response(null, { status: 204 });
      },
    },
  },
});