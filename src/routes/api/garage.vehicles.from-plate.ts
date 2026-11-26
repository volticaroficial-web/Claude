import { createFileRoute } from "@tanstack/react-router";
import { normalizePlateForLookup } from "@/lib/plate-utils";

export const Route = createFileRoute("/api/garage/vehicles/from-plate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { getAppUserId } = await import("@/lib/api-auth.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const userId = await getAppUserId(request);
        if (!userId) return Response.json({ error: "Não autenticado" }, { status: 401 });

        const body = await request.json().catch(() => ({}));
        const plate = body.licensePlate ? normalizePlateForLookup(String(body.licensePlate)) : null;

        // VoltiCar é voltada para elétricos/híbridos, mas permitimos o cadastro
        // de qualquer veículo retornado pela consulta de placa — o aviso é exibido no cliente.

        const { count } = await supabaseAdmin
          .from("user_vehicles")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId);
        const isFirst = (count ?? 0) === 0;

        const { data, error } = await supabaseAdmin
          .from("user_vehicles")
          .insert({
            user_id: userId,
            version_id: null,
            brand_text: body.brandText || null,
            model_text: body.modelText || null,
            nickname: body.nickname || null,
            color: body.color || null,
            license_plate: plate,
            current_km: Number(body.currentKm) || 0,
            purchase_year: body.purchaseYear ? Number(body.purchaseYear) : (body.yearText ? Number(body.yearText) : null),
            is_default: isFirst,
          })
          .select("*")
          .maybeSingle();
        if (error || !data) return Response.json({ error: error?.message || "Falha ao adicionar" }, { status: 500 });

        try {
          const { notifyAdmin } = await import("@/lib/admin-notify.server");
          await notifyAdmin({ kind: "vehicle_created", title: `${data.brand_text || ""} ${data.model_text || ""}`.trim() || data.license_plate || `Veículo #${data.id}`, details: { veiculoId: data.id, usuarioId: userId, placa: data.license_plate || "—", marca: data.brand_text || "—", modelo: data.model_text || "—", apelido: data.nickname || "—", ano: data.purchase_year || "—" } });
        } catch {}

        try {
          const { notifyUserVehicleAdded } = await import("@/lib/admin-notify.server");
          const label = `${data.brand_text || ""} ${data.model_text || ""}`.trim() || data.license_plate || `Veículo #${data.id}`;
          await notifyUserVehicleAdded({
            userId,
            vehicleLabel: label,
            details: {
              Placa: data.license_plate || "—",
              Marca: data.brand_text || "—",
              Modelo: data.model_text || "—",
              Apelido: data.nickname || "—",
              Ano: data.purchase_year || "—",
              "KM atual": data.current_km || 0,
            },
          });
        } catch {}

        return Response.json({
          id: data.id, userId: data.user_id, versionId: data.version_id,
          brandText: data.brand_text, modelText: data.model_text,
          nickname: data.nickname, color: data.color, licensePlate: data.license_plate,
          currentKm: data.current_km, purchaseYear: data.purchase_year, isDefault: data.is_default,
          shareToken: data.share_token, createdAt: data.created_at, updatedAt: data.updated_at,
        });
      },
    },
  },
});
