import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/garage/vehicles/$id")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const { getGarageContext, cleanPlate, mapVehicle } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;
        const body = await request.json().catch(() => ({}));
        const patch: any = { updated_at: new Date().toISOString() };
        if ("nickname" in body) patch.nickname = body.nickname || null;
        if ("color" in body) patch.color = body.color || null;
        if ("licensePlate" in body) patch.license_plate = cleanPlate(body.licensePlate);
        if ("currentKm" in body) patch.current_km = Math.max(0, Number(body.currentKm) || 0);
        if ("purchaseYear" in body) patch.purchase_year = body.purchaseYear ? Number(body.purchaseYear) : null;
        if ("fipeBrandCode" in body) patch.fipe_brand_code = body.fipeBrandCode || null;
        if ("fipeModelCode" in body) patch.fipe_model_code = body.fipeModelCode || null;
        if ("fipeYearCode" in body) patch.fipe_year_code = body.fipeYearCode || null;
        if ("fipeCode" in body) patch.fipe_code = body.fipeCode || null;
        if (body.isDefault === true) {
          await ctx.supabaseAdmin.from("user_vehicles").update({ is_default: false }).eq("user_id", ctx.userId);
          patch.is_default = true;
        }
        const { data, error } = await ctx.supabaseAdmin.from("user_vehicles").update(patch).eq("id", vehicleId).select("*").maybeSingle();
        if (error || !data) return Response.json({ error: error?.message || "Falha ao atualizar" }, { status: 500 });
        return Response.json(mapVehicle(data));
      },
      DELETE: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const { getGarageContext } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;
        const wasDefault = !!ctx.vehicle!.is_default;
        const { error } = await ctx.supabaseAdmin.from("user_vehicles").delete().eq("id", vehicleId);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        if (wasDefault) {
          const { data: next } = await ctx.supabaseAdmin.from("user_vehicles").select("id").eq("user_id", ctx.userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
          if (next?.id) await ctx.supabaseAdmin.from("user_vehicles").update({ is_default: true }).eq("id", next.id);
        }
        return new Response(null, { status: 204 });
      },
    },
  },
});