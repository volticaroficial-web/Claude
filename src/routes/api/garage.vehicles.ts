import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/garage/vehicles")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAppUserId } = await import("@/lib/api-auth.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const userId = await getAppUserId(request);
        if (!userId) return Response.json({ error: "Não autenticado" }, { status: 401 });

        const { data: vehicles, error } = await supabaseAdmin
          .from("user_vehicles")
          .select("*")
          .eq("user_id", userId)
          .order("is_default", { ascending: false })
          .order("created_at", { ascending: false });
        if (error) return Response.json({ error: error.message }, { status: 500 });

        const versionIds = Array.from(new Set((vehicles ?? []).map((v) => v.version_id).filter((x): x is number => !!x)));
        const versionsMap = new Map<number, any>();
        const modelsMap = new Map<number, any>();
        const brandsMap = new Map<number, any>();
        if (versionIds.length) {
          const { data: vers } = await supabaseAdmin.from("vehicle_versions").select("*").in("id", versionIds);
          (vers ?? []).forEach((v) => versionsMap.set(v.id, v));
          const modelIds = Array.from(new Set((vers ?? []).map((v) => v.model_id)));
          if (modelIds.length) {
            const { data: mods } = await supabaseAdmin.from("vehicle_models").select("*").in("id", modelIds);
            (mods ?? []).forEach((m) => modelsMap.set(m.id, m));
            const brandIds = Array.from(new Set((mods ?? []).map((m) => m.brand_id)));
            if (brandIds.length) {
              const { data: brs } = await supabaseAdmin.from("vehicle_brands").select("*").in("id", brandIds);
              (brs ?? []).forEach((b) => brandsMap.set(b.id, b));
            }
          }
        }

        // Fallback resolver for vehicles added by plate (no version_id) — resolve model via brand_text/model_text
        const { resolveModelByText } = await import("@/lib/garage-api-utils.server");
        const result = await Promise.all((vehicles ?? []).map(async (v) => {
          const ver = v.version_id ? versionsMap.get(v.version_id) : null;
          let mod = ver ? modelsMap.get(ver.model_id) : null;
          let brand = mod ? brandsMap.get(mod.brand_id) : null;
          if (!mod) {
            const resolved = await resolveModelByText(supabaseAdmin, v.brand_text, v.model_text);
            mod = resolved.model;
            brand = brand ?? resolved.brand;
          }
          return {
            vehicle: mapVehicle(v),
            version: ver ? mapVersion(ver) : null,
            model: mod ? { id: mod.id, brandId: mod.brand_id, name: mod.name, slug: mod.slug, type: mod.type, imageUrl: mod.image_url } : null,
            brand: brand ? { id: brand.id, name: brand.name, slug: brand.slug, logoUrl: brand.logo_url } : null,
          };
        }));
        return Response.json(result);
      },

      POST: async ({ request }) => {
        const { getAppUserId } = await import("@/lib/api-auth.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const userId = await getAppUserId(request);
        if (!userId) return Response.json({ error: "Não autenticado" }, { status: 401 });

        const body = await request.json().catch(() => ({}));
        const versionId = Number(body.versionId);
        if (!Number.isFinite(versionId)) return Response.json({ error: "versionId obrigatório" }, { status: 400 });

        const { count } = await supabaseAdmin
          .from("user_vehicles")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId);
        const isFirst = (count ?? 0) === 0;

        const { data, error } = await supabaseAdmin
          .from("user_vehicles")
          .insert({
            user_id: userId,
            version_id: versionId,
            nickname: body.nickname || null,
            color: body.color || null,
            license_plate: body.licensePlate ? String(body.licensePlate).toUpperCase().replace(/[^A-Z0-9]/g, "") : null,
            current_km: Number(body.currentKm) || 0,
            purchase_year: body.purchaseYear ? Number(body.purchaseYear) : null,
            is_default: isFirst,
          })
          .select("*")
          .maybeSingle();
        if (error || !data) return Response.json({ error: error?.message || "Falha ao adicionar" }, { status: 500 });

        try {
          const { notifyAdmin } = await import("@/lib/admin-notify.server");
          await notifyAdmin({ kind: "vehicle_created", title: data.nickname || data.license_plate || `Veículo #${data.id}`, details: { veiculoId: data.id, usuarioId: userId, placa: data.license_plate || "—", apelido: data.nickname || "—", versionId: data.version_id || "—", cor: data.color || "—", km: data.current_km || 0 } });
        } catch {}

        try {
          const { notifyUserVehicleAdded } = await import("@/lib/admin-notify.server");
          // Resolve marca/modelo pela versão para um label bonito no e-mail
          let label = data.nickname || data.license_plate || `Veículo #${data.id}`;
          if (data.version_id) {
            const { data: ver } = await supabaseAdmin.from("vehicle_versions").select("name, model_id").eq("id", data.version_id).maybeSingle();
            if (ver?.model_id) {
              const { data: mod } = await supabaseAdmin.from("vehicle_models").select("name, brand_id").eq("id", ver.model_id).maybeSingle();
              if (mod?.brand_id) {
                const { data: br } = await supabaseAdmin.from("vehicle_brands").select("name").eq("id", mod.brand_id).maybeSingle();
                label = `${br?.name || ""} ${mod?.name || ""} ${ver?.name || ""}`.trim() || label;
              }
            }
          }
          await notifyUserVehicleAdded({
            userId,
            vehicleLabel: label,
            details: {
              Placa: data.license_plate || "—",
              Apelido: data.nickname || "—",
              Cor: data.color || "—",
              Ano: data.purchase_year || "—",
              "KM atual": data.current_km || 0,
            },
          });
        } catch {}

        return Response.json(mapVehicle(data));
      },
    },
  },
});

function mapVehicle(v: any) {
  return {
    id: v.id, userId: v.user_id, versionId: v.version_id,
    brandText: v.brand_text, modelText: v.model_text,
    nickname: v.nickname, color: v.color, licensePlate: v.license_plate,
    currentKm: v.current_km, purchaseYear: v.purchase_year, isDefault: v.is_default,
    shareToken: v.share_token,
    fipeBrandCode: v.fipe_brand_code ?? null,
    fipeModelCode: v.fipe_model_code ?? null,
    fipeYearCode: v.fipe_year_code ?? null,
    fipeCode: v.fipe_code ?? null,
    createdAt: v.created_at, updatedAt: v.updated_at,
  };
}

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
