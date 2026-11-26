import { createFileRoute } from "@tanstack/react-router";

function mapAppt(r: any) {
  return {
    id: r.id, workshopId: r.workshop_id, clientName: r.client_name, clientPhone: r.client_phone,
    vehicleInfo: r.vehicle_info, serviceType: r.service_type, scheduledAt: r.scheduled_at,
    status: r.status, notes: r.notes, createdAt: r.created_at,
  };
}

export const Route = createFileRoute("/api/workshops/$id/appointments")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const workshopId = Number(params.id);
        if (!Number.isFinite(workshopId)) return Response.json([], { status: 400 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.from("workshop_appointments")
          .select("*").eq("workshop_id", workshopId).order("scheduled_at", { ascending: true });
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json((data ?? []).map(mapAppt));
      },
      POST: async ({ request, params }) => {
        const workshopId = Number(params.id);
        if (!Number.isFinite(workshopId)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;
        const body = (await request.json().catch(() => ({}))) as any;
        if (!body.clientName || !body.clientPhone || !body.scheduledAt) {
          return Response.json({ error: "Campos obrigatórios faltando" }, { status: 400 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.from("workshop_appointments").insert({
          workshop_id: workshopId,
          client_name: body.clientName,
          client_phone: body.clientPhone,
          vehicle_info: body.vehicleInfo || null,
          service_type: body.serviceType || null,
          scheduled_at: new Date(body.scheduledAt).toISOString(),
          notes: body.notes || null,
          status: "agendado",
        }).select("*").maybeSingle();
        if (error) return Response.json({ error: error.message }, { status: 500 });

        // Notifica dono da oficina: push (in-app) + e-mail branded
        try {
          const { data: ws } = await supabaseAdmin
            .from("workshops").select("name, owner_user_id").eq("id", workshopId).maybeSingle();
          if (ws?.owner_user_id) {
            const { data: owner } = await supabaseAdmin
              .from("users").select("auth_user_id, email, name").eq("id", ws.owner_user_id).maybeSingle();
            const when = new Date(body.scheduledAt).toLocaleString("pt-BR");
            if (owner?.auth_user_id) {
              await supabaseAdmin.from("user_notifications").insert({
                user_id: owner.auth_user_id,
                type: "appointment",
                title: `Novo agendamento em ${ws.name ?? "sua oficina"}`,
                body: `${body.clientName} — ${when}${body.serviceType ? " (" + body.serviceType + ")" : ""}`,
                link: `/painel`,
              });
            }
            if (owner?.email) {
              const { sendAppointmentToOwnerEmail } = await import("@/lib/branded-notifications.server");
              await sendAppointmentToOwnerEmail({
                to: owner.email,
                ownerName: owner.name,
                workshopName: ws.name ?? "sua oficina",
                clientName: body.clientName,
                clientPhone: body.clientPhone,
                vehicleInfo: body.vehicleInfo,
                serviceType: body.serviceType,
                scheduledAt: body.scheduledAt,
                notes: body.notes,
              });
            }
          }
        } catch (e) { console.error("[appointments] notify failed:", e); }

        return Response.json(mapAppt(data));
      },

    },
  },
});
