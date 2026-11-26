import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/auth/me")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAuthUserFromRequest, getAppUserId } = await import("@/lib/api-auth.server");
        const u = await getAuthUserFromRequest(request);
        if (!u) return Response.json({ user: null }, { status: 401 });
        const appUserId = await getAppUserId(request);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: row } = await supabaseAdmin
          .from("users")
          .select("id, name, email, phone, email_verified, workshop_id, auth_user_id")
          .eq("auth_user_id", u.id)
          .maybeSingle();
        const { data: roleRows } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", u.id);
        const roles = (roleRows ?? []).map((r: any) => r.role);
        const role = roles.includes("admin") ? "admin" : roles.includes("owner") ? "owner" : "user";
        return Response.json({
          user: {
            id: appUserId ?? row?.id ?? 0,
            authUserId: u.id,
            name: row?.name ?? u.email?.split("@")[0] ?? "Usuário",
            email: row?.email ?? u.email ?? "",
            phone: row?.phone ?? null,
            emailVerified: row?.email_verified ?? !!u.email_confirmed_at,
            workshopId: row?.workshop_id ?? null,
            role,
          },
        });
      },
    },
  },
});
