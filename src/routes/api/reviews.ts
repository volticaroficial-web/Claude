import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/reviews")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const workshopId = Number(url.searchParams.get("workshopId"));
        const limit = Math.min(Number(url.searchParams.get("limit")) || 50, 100);
        const offset = Number(url.searchParams.get("offset")) || 0;
        if (!Number.isFinite(workshopId)) return Response.json([], { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { mapReview } = await import("@/lib/api-mappers.server");
        const { data } = await supabaseAdmin
          .from("reviews").select("*")
          .eq("workshop_id", workshopId)
          .eq("pending", false)
          .order("created_at", { ascending: false })
          .range(offset, offset + limit - 1);
        return Response.json((data ?? []).map(mapReview));
      },
      POST: async ({ request }) => {
        const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
        if (!token) return Response.json({ error: 'Entre na sua conta para avaliar' }, { status: 401 });
        const body = (await request.json().catch(() => ({}))) as any;
        const workshopId = Number(body?.workshopId);
        const rating = Number(body?.rating);
        if (!Number.isFinite(workshopId) || !rating || rating < 1 || rating > 5) {
          return Response.json({ error: "Dados inválidos" }, { status: 400 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token);
        if (authError || !auth.user?.email) return Response.json({ error: 'Sessão inválida' }, { status: 401 });
        const { mapReview } = await import("@/lib/api-mappers.server");
        const { data, error } = await supabaseAdmin.from("reviews").insert({
          workshop_id: workshopId,
          author_name: body.authorName ?? null,
          author_email: auth.user.email,
          rating, comment: body.comment ?? null,
          pending: true,
        }).select("*").maybeSingle();
        if (error) return Response.json({ error: error.message }, { status: 500 });

        // No publication or author email before admin approval.

        return Response.json(mapReview(data));
      },

    },
  },
});
