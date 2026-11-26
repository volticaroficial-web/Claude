import { createFileRoute } from "@tanstack/react-router";

function mapStation(r: any) {
  return {
    id: r.id, name: r.name, description: r.description,
    lat: r.lat, lng: r.lng, address: r.address, city: r.city, state: r.state,
    powerKw: r.power_kw, connectorType: r.connector_type,
    priceType: r.price_type, pricePerKwh: r.price_per_kwh, pricePerHour: r.price_per_hour,
    status: r.status, hours: r.hours, isVerified: r.is_verified, isPublic: r.is_public,
    phone: r.phone, whatsapp: r.whatsapp, network: r.network, localType: r.local_type,
    submittedByType: r.submitted_by_type, workshopId: r.workshop_id, createdAt: r.created_at,
  };
}

const allowedStatus = new Set(["available", "occupied", "maintenance", "offline"]);

export const Route = createFileRoute("/api/charging-stations/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = Number(params.id);
        if (!Number.isFinite(id)) return Response.json(null, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin.from("charging_stations").select("*").eq("id", id).maybeSingle();
        if (!data) return Response.json(null, { status: 404 });
        return Response.json(mapStation(data));
      },
      PUT: async ({ request, params }) => {
        // Public status report (no auth) — limited to status only
        const id = Number(params.id);
        if (!Number.isFinite(id)) return Response.json({ ok: false }, { status: 400 });
        const body = (await request.json().catch(() => ({}))) as { status?: string };
        if (!body.status || !allowedStatus.has(body.status)) return Response.json({ error: "status inválido" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("charging_stations").update({ status: body.status }).eq("id", id);
        return Response.json({ ok: true });
      },
      PATCH: async ({ request, params }) => {
        // Owner edit (auth required)
        const id = Number(params.id);
        if (!Number.isFinite(id)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const u = await getAuthUserFromRequest(request);
        if (!u) return Response.json({ error: "Não autenticado" }, { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: station } = await supabaseAdmin.from("charging_stations").select("submitted_by").eq("id", id).maybeSingle();
        if (!station) return Response.json({ error: "Eletroposto não encontrado" }, { status: 404 });
        const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", u.id);
        const isAdmin = (roles ?? []).some((r: any) => r.role === "admin");
        if (!isAdmin && String((station as any).submitted_by) !== String(u.id)) {
          return Response.json({ error: "Sem permissão" }, { status: 403 });
        }
        const body = (await request.json().catch(() => ({}))) as Record<string, any>;
        const map: Record<string, string> = {
          name: "name", description: "description", address: "address", city: "city", state: "state",
          lat: "lat", lng: "lng", powerKw: "power_kw", connectorType: "connector_type",
          priceType: "price_type", pricePerKwh: "price_per_kwh", pricePerHour: "price_per_hour",
          status: "status", hours: "hours", phone: "phone", whatsapp: "whatsapp",
          network: "network", localType: "local_type", isPublic: "is_public",
        };
        const update: Record<string, any> = {};
        for (const [k, v] of Object.entries(body)) {
          if (map[k]) update[map[k]] = v === "" ? null : v;
        }
        if (Object.keys(update).length === 0) return Response.json({ error: "Nada a atualizar" }, { status: 400 });
        const { error } = await supabaseAdmin.from("charging_stations").update(update as any).eq("id", id);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json({ ok: true });
      },
    },
  },
});
