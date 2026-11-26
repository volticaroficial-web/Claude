import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/garage/vehicles/$id/service-records/$recordId")({
  server: {
    handlers: {
      DELETE: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const recordId = Number(params.recordId);
        const { getGarageContext } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;
        const { error } = await ctx.supabaseAdmin.from("service_records").delete().eq("id", recordId).eq("user_vehicle_id", vehicleId);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return new Response(null, { status: 204 });
      },
    },
  },
});