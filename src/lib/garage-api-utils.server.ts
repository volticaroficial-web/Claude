export function cleanPlate(value: unknown) {
  const plate = value == null ? "" : String(value);
  return plate.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7) || null;
}

export function mapVehicle(v: any) {
  return {
    id: v.id,
    userId: v.user_id,
    versionId: v.version_id,
    brandText: v.brand_text,
    modelText: v.model_text,
    nickname: v.nickname,
    color: v.color,
    licensePlate: v.license_plate,
    currentKm: v.current_km,
    purchaseYear: v.purchase_year,
    isDefault: v.is_default,
    shareToken: v.share_token,
    fipeBrandCode: v.fipe_brand_code ?? null,
    fipeModelCode: v.fipe_model_code ?? null,
    fipeYearCode: v.fipe_year_code ?? null,
    fipeCode: v.fipe_code ?? null,
    createdAt: v.created_at,
    updatedAt: v.updated_at,
  };
}

export function mapServiceRecord(r: any) {
  return {
    id: r.id,
    userVehicleId: r.user_vehicle_id,
    title: r.title,
    description: r.description,
    kmAtService: r.km_at_service,
    servicedAt: r.serviced_at,
    workshopName: r.workshop_name,
    cost: r.cost,
    createdAt: r.created_at,
  };
}

export function mapExpense(e: any) {
  return {
    id: e.id,
    userVehicleId: e.user_vehicle_id,
    category: e.category,
    description: e.description,
    amount: String(e.amount),
    expenseDate: e.expense_date,
    notes: e.notes,
    createdAt: e.created_at,
  };
}

export function mapVersion(v: any) {
  return {
    id: v.id,
    modelId: v.model_id,
    year: v.year,
    name: v.name,
    batteryKwh: v.battery_kwh,
    rangeKm: v.range_km,
    motorKw: v.motor_kw,
    motorHp: v.motor_hp,
    torqueNm: v.torque_nm,
    acChargingKw: v.ac_charging_kw,
    dcChargingKw: v.dc_charging_kw,
    chargingConnector: v.charging_connector,
    chargingTimeH: v.charging_time_h,
    zeroTo100: v.zero_to_100,
    topSpeedKmh: v.top_speed_kmh,
    weightKg: v.weight_kg,
    warrantyBatteryYears: v.warranty_battery_years,
    warrantyBatteryKm: v.warranty_battery_km,
  };
}

export async function getGarageContext(request: Request, vehicleId?: number) {
  const { getAppUserId } = await import("@/lib/api-auth.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const userId = await getAppUserId(request);
  if (!userId) return { error: Response.json({ error: "Não autenticado" }, { status: 401 }) } as const;
  if (vehicleId == null) return { supabaseAdmin, userId } as const;

  const { data: vehicle, error } = await supabaseAdmin
    .from("user_vehicles")
    .select("*")
    .eq("id", vehicleId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) return { error: Response.json({ error: error.message }, { status: 500 }) } as const;
  if (!vehicle) return { error: Response.json({ error: "Veículo não encontrado" }, { status: 404 }) } as const;
  return { supabaseAdmin, userId, vehicle } as const;
}

export async function resolveModelByText(supabaseAdmin: any, brandText: string | null, modelText: string | null) {
  if (!brandText || !modelText) return { model: null, brand: null };
  // 1) match brand by name (case-insensitive)
  const { data: brands } = await supabaseAdmin
    .from("vehicle_brands").select("*").ilike("name", brandText.trim());
  const brand = brands?.[0] ?? null;
  if (!brand) return { model: null, brand: null };
  // 2) match model by name within brand (try exact ilike then partial)
  const mt = modelText.trim();
  let { data: models } = await supabaseAdmin
    .from("vehicle_models").select("*").eq("brand_id", brand.id).ilike("name", mt);
  if (!models?.length) {
    const r = await supabaseAdmin
      .from("vehicle_models").select("*").eq("brand_id", brand.id).ilike("name", `%${mt}%`);
    models = r.data;
  }
  const model = models?.[0] ?? null;
  return { model, brand };
}

export async function buildVehicleDetails(supabaseAdmin: any, vehicle: any) {
  let version: any = null;
  let model: any = null;
  let brand: any = null;
  if (vehicle.version_id) {
    const { data: v } = await supabaseAdmin.from("vehicle_versions").select("*").eq("id", vehicle.version_id).maybeSingle();
    version = v ?? null;
    if (version?.model_id) {
      const { data: m } = await supabaseAdmin.from("vehicle_models").select("*").eq("id", version.model_id).maybeSingle();
      model = m ?? null;
      if (model?.brand_id) {
        const { data: b } = await supabaseAdmin.from("vehicle_brands").select("*").eq("id", model.brand_id).maybeSingle();
        brand = b ?? null;
      }
    }
  }
  // Fallback: vehicle added by plate (no version_id) — try to resolve model via brand_text/model_text
  if (!model) {
    const resolved = await resolveModelByText(supabaseAdmin, vehicle.brand_text, vehicle.model_text);
    model = resolved.model;
    brand = brand ?? resolved.brand;
  }
  return {
    vehicle: mapVehicle(vehicle),
    version: version ? mapVersion(version) : null,
    model: model ? { id: model.id, brandId: model.brand_id, name: model.name, slug: model.slug, type: model.type, imageUrl: model.image_url } : null,
    brand: brand ? { id: brand.id, name: brand.name, slug: brand.slug, logoUrl: brand.logo_url } : null,
  };
}