import { createFileRoute } from "@tanstack/react-router";

// Public read-only catalog endpoints used by the "Add vehicle" modal.
// Mirrors paths consumed by src/hooks/use-garage.ts:
//   /api/garage/catalog/brands
//   /api/garage/catalog/brands/:brandId/models
//   /api/garage/catalog/models/:modelId/versions
//   /api/garage/catalog/models/:modelId/maintenance
//   /api/garage/catalog/versions/:versionId
export const Route = createFileRoute("/api/garage/catalog/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const splat = String(params._splat || "").replace(/^\/+|\/+$/g, "");
        const parts = splat.split("/").filter(Boolean);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        try {
          // /brands
          if (parts.length === 1 && parts[0] === "brands") {
            const { data, error } = await supabaseAdmin
              .from("vehicle_brands")
              .select("id, name, slug, logo_url")
              .order("name", { ascending: true });
            if (error) throw error;
            return Response.json(
              (data ?? []).map((b) => ({ id: b.id, name: b.name, slug: b.slug, logoUrl: b.logo_url })),
            );
          }

          // /brands/:brandId/models
          if (parts.length === 3 && parts[0] === "brands" && parts[2] === "models") {
            const brandId = Number(parts[1]);
            if (!Number.isFinite(brandId)) return Response.json({ error: "brandId inválido" }, { status: 400 });
            const { data, error } = await supabaseAdmin
              .from("vehicle_models")
              .select("id, brand_id, name, slug, type, image_url")
              .eq("brand_id", brandId)
              .order("name", { ascending: true });
            if (error) throw error;
            return Response.json(
              (data ?? []).map((m) => ({
                id: m.id, brandId: m.brand_id, name: m.name, slug: m.slug, type: m.type, imageUrl: m.image_url,
              })),
            );
          }

          // /models/:modelId/versions
          if (parts.length === 3 && parts[0] === "models" && parts[2] === "versions") {
            const modelId = Number(parts[1]);
            if (!Number.isFinite(modelId)) return Response.json({ error: "modelId inválido" }, { status: 400 });
            const { data, error } = await supabaseAdmin
              .from("vehicle_versions")
              .select("*")
              .eq("model_id", modelId)
              .order("year", { ascending: false })
              .order("name", { ascending: true });
            if (error) throw error;
            return Response.json((data ?? []).map(mapVersion));
          }

          // /models/:modelId/maintenance
          if (parts.length === 3 && parts[0] === "models" && parts[2] === "maintenance") {
            const modelId = Number(parts[1]);
            if (!Number.isFinite(modelId)) return Response.json({ error: "modelId inválido" }, { status: 400 });
            const { data, error } = await supabaseAdmin
              .from("maintenance_templates")
              .select("id, type, title, description, interval_km, interval_months, priority")
              .eq("model_id", modelId);
            if (error) throw error;
            return Response.json(
              (data ?? []).map((t) => ({
                id: t.id, type: t.type, title: t.title, description: t.description,
                intervalKm: t.interval_km, intervalMonths: t.interval_months, priority: t.priority,
              })),
            );
          }

          // /versions/:versionId
          if (parts.length === 2 && parts[0] === "versions") {
            const versionId = Number(parts[1]);
            if (!Number.isFinite(versionId)) return Response.json({ error: "versionId inválido" }, { status: 400 });
            const { data: v, error: vErr } = await supabaseAdmin
              .from("vehicle_versions").select("*").eq("id", versionId).maybeSingle();
            if (vErr) throw vErr;
            if (!v) return Response.json({ error: "Versão não encontrada" }, { status: 404 });
            const { data: m, error: mErr } = await supabaseAdmin
              .from("vehicle_models").select("id, brand_id, name, slug, type, image_url").eq("id", v.model_id).maybeSingle();
            if (mErr) throw mErr;
            const { data: b } = m ? await supabaseAdmin
              .from("vehicle_brands").select("id, name, slug, logo_url").eq("id", m.brand_id).maybeSingle() : { data: null };
            return Response.json({
              version: mapVersion(v),
              model: m ? { id: m.id, brandId: m.brand_id, name: m.name, slug: m.slug, type: m.type, imageUrl: m.image_url } : null,
              brand: b ? { id: b.id, name: b.name, slug: b.slug, logoUrl: b.logo_url } : null,
            });
          }

          return Response.json({ error: "Endpoint não encontrado", path: splat }, { status: 404 });
        } catch (e: any) {
          return Response.json({ error: e?.message || "Erro ao buscar catálogo" }, { status: 500 });
        }
      },
    },
  },
});

function mapVersion(v: any) {
  return {
    id: v.id, modelId: v.model_id, year: v.year, name: v.name,
    batteryKwh: v.battery_kwh, rangeKm: v.range_km,
    motorKw: v.motor_kw, motorHp: v.motor_hp, torqueNm: v.torque_nm,
    acChargingKw: v.ac_charging_kw, dcChargingKw: v.dc_charging_kw,
    chargingConnector: v.charging_connector, chargingTimeH: v.charging_time_h,
    zeroTo100: v.zero_to_100, topSpeedKmh: v.top_speed_kmh, weightKg: v.weight_kg,
    warrantyBatteryYears: v.warranty_battery_years, warrantyBatteryKm: v.warranty_battery_km,
  };
}
