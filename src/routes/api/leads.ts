import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/leads")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAuthUserFromRequest, getAppUserId } = await import("@/lib/api-auth.server");
        const authU = await getAuthUserFromRequest(request);
        if (!authU) return Response.json([], { status: 401 });
        const appUserId = await getAppUserId(request);
        const url = new URL(request.url);
        const workshopId = url.searchParams.get("workshopId");
        const status = url.searchParams.get("status");
        const limit = Math.min(Number(url.searchParams.get("limit")) || 50, 200);
        const offset = Number(url.searchParams.get("offset")) || 0;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { mapLead } = await import("@/lib/api-mappers.server");
        const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", authU.id);
        const isAdmin = (roles ?? []).some((r: any) => r.role === "admin");
        let q = supabaseAdmin.from("leads").select("*, workshops!inner(owner_user_id)");
        if (workshopId) q = q.eq("workshop_id", Number(workshopId));
        if (status) q = q.eq("status", status);
        if (!isAdmin) q = q.eq("workshops.owner_user_id", appUserId ?? -1);
        q = q.order("created_at", { ascending: false }).range(offset, offset + limit - 1);
        const { data } = await q;
        return Response.json((data ?? []).map(mapLead));
      },
      POST: async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as any;
        const workshopId = Number(body?.workshopId);
        if (!Number.isFinite(workshopId) || !body?.name || !body?.phone) {
          return Response.json({ error: "Dados inválidos" }, { status: 400 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { mapLead } = await import("@/lib/api-mappers.server");
        const { data, error } = await supabaseAdmin.from("leads").insert({
          workshop_id: workshopId,
          name: body.name, phone: body.phone,
          email: body.email ?? null, message: body.message ?? null,
          service_type: body.serviceType ?? null, status: "new",
        }).select("*").maybeSingle();
        if (error) return Response.json({ error: error.message }, { status: 500 });

        // Notifica dono da oficina (trigger DB envia push automaticamente)
        try {
          const { data: ws } = await supabaseAdmin
            .from("workshops").select("name, owner_user_id").eq("id", workshopId).maybeSingle();
          if (ws?.owner_user_id) {
            const { data: owner } = await supabaseAdmin
              .from("users").select("auth_user_id").eq("id", ws.owner_user_id).maybeSingle();
            if (owner?.auth_user_id) {
              await supabaseAdmin.from("user_notifications").insert({
                user_id: owner.auth_user_id,
                type: "lead",
                title: `Novo lead em ${ws.name ?? "sua oficina"}`,
                body: `${body.name} (${body.phone})${body.message ? ": " + String(body.message).slice(0, 100) : ""}`,
                link: `/painel`,
              });
            }
          }
        } catch (e) { console.error("[leads] notify failed:", e); }

        return Response.json(mapLead(data));
      },

    },
  },
});
