import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops/$id/appointments/$apptId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) => {
        const workshopId = Number(params.id);
        const apptId = Number(params.apptId);
        if (!Number.isFinite(workshopId) || !Number.isFinite(apptId)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;
        const body = (await request.json().catch(() => ({}))) as any;
        const update: Record<string, any> = {};
        if (body.status) update.status = body.status;
        if (body.notes !== undefined) update.notes = body.notes;
        if (body.scheduledAt) update.scheduled_at = new Date(body.scheduledAt).toISOString();
        if (Object.keys(update).length === 0) return Response.json({ error: "Nada a atualizar" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.from("workshop_appointments")
          .update(update as any).eq("id", apptId).eq("workshop_id", workshopId);
        if (error) return Response.json({ error: error.message }, { status: 500 });

        // E-mail branded quando muda status
        if (body.status) {
          try {
            const { data: appt } = await supabaseAdmin.from("workshop_appointments")
              .select("client_name, scheduled_at").eq("id", apptId).maybeSingle();
            const { data: ws } = await supabaseAdmin.from("workshops")
              .select("name, owner_user_id").eq("id", workshopId).maybeSingle();
            if (ws?.owner_user_id) {
              const { data: owner } = await supabaseAdmin.from("users")
                .select("email, name").eq("id", ws.owner_user_id).maybeSingle();
              if (owner?.email && appt) {
                const { sendAppointmentStatusEmail } = await import("@/lib/branded-notifications.server");
                await sendAppointmentStatusEmail({
                  to: owner.email, ownerName: owner.name,
                  workshopName: ws.name ?? "sua oficina",
                  clientName: appt.client_name, scheduledAt: appt.scheduled_at,
                  status: body.status,
                });
              }
            }
          } catch (e) { console.error("[appt-status] email failed:", e); }
        }
        return Response.json({ ok: true });
      },
      DELETE: async ({ request, params }) => {
        const workshopId = Number(params.id);
        const apptId = Number(params.apptId);
        if (!Number.isFinite(workshopId) || !Number.isFinite(apptId)) return Response.json({ error: "ID inválido" }, { status: 400 });
        const { requireWorkshopOwner } = await import("@/lib/workshop-owner.server");
        const check = await requireWorkshopOwner(request, workshopId);
        if ("error" in check) return check.error;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.from("workshop_appointments")
          .delete().eq("id", apptId).eq("workshop_id", workshopId);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return new Response(null, { status: 204 });
      },
    },
  },
});
