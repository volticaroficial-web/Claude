import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshops")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const sp = url.searchParams;
        const limit = Math.min(Number(sp.get("limit")) || 20, 100);
        const offset = Number(sp.get("offset")) || 0;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { mapWorkshop } = await import("@/lib/api-mappers.server");
        let q = supabaseAdmin.from("workshops").select("*", { count: "exact" });
        // Visibilidade pública: somente anúncios aprovados pelo admin E com plano
        // ativo (ou criados pelo admin). Admin pode forçar incluir tudo via includeAll=1.
        const includeAll = sp.get("includeAll") === "1";
        if (!includeAll) {
          q = q.eq("admin_approved", true).or("subscription_status.eq.active,is_admin_created.eq.true");
        }
        const search = sp.get("search"); if (search) q = q.or(`name.ilike.%${search}%,city.ilike.%${search}%,address.ilike.%${search}%`);
        const city = sp.get("city"); if (city) q = q.ilike("city", city);
        const state = sp.get("state"); if (state) q = q.ilike("state", state);
        const neighborhood = sp.get("neighborhood"); if (neighborhood) q = q.ilike("neighborhood", neighborhood);
        const verified = sp.get("verified"); if (verified === "true") q = q.eq("verified", true); else if (verified === "false") q = q.eq("verified", false);
        const plan = sp.get("plan"); if (plan) q = q.eq("plan", plan);
        const providerType = sp.get("providerType");
        if (providerType === "servicos") {
          // "Serviços" = tudo que não é oficina
          q = q.neq("provider_type", "oficina");
        } else if (providerType) {
          q = q.eq("provider_type", providerType);
        }
        const minRating = sp.get("minRating"); if (minRating) q = q.gte("avg_rating", Number(minRating));
        const serviceType = sp.get("serviceType"); if (serviceType) q = q.contains("service_types", [serviceType]);
        const brand = sp.get("brand"); if (brand) q = q.contains("brands", [brand]);
        q = q.order("avg_rating", { ascending: false }).range(offset, offset + limit - 1);
        const { data, count, error } = await q;
        if (error) return Response.json({ workshops: [], total: 0, error: error.message }, { status: 500 });
        return Response.json(
          { workshops: (data ?? []).map(mapWorkshop), total: count ?? 0 },
          { headers: { "Cache-Control": "public, max-age=30, s-maxage=120, stale-while-revalidate=600" } },
        );
      },
      POST: async ({ request }) => {
        const { getAppUserId } = await import("@/lib/api-auth.server");
        const appUserId = await getAppUserId(request);
        if (!appUserId) return Response.json({ error: "Não autenticado" }, { status: 401 });
        const body = (await request.json().catch(() => ({}))) as any;
        if (!body?.name || !body?.city || !body?.state) {
          return Response.json({ error: "Campos obrigatórios faltando" }, { status: 400 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { mapWorkshop } = await import("@/lib/api-mappers.server");

        // Publicação administrativa: admin publica direto (oficina OU serviço), sem cobrança.
        let adminPublish = false;
        const { data: creator } = await supabaseAdmin
          .from("users").select("auth_user_id").eq("id", appUserId).maybeSingle();
        if (creator?.auth_user_id) {
          const { data: isAdmin } = await supabaseAdmin
            .rpc("has_role", { _user_id: creator.auth_user_id, _role: "admin" });
          adminPublish = Boolean(isAdmin);
        }

        const slug = String(body.name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Math.random().toString(36).slice(2, 7);
        const insert: any = {
          name: body.name, slug, description: body.description ?? null,
          city: body.city, state: body.state, neighborhood: body.neighborhood ?? null,
          address: body.address ?? "", zip_code: body.zipCode ?? null,
          lat: body.lat ?? 0, lng: body.lng ?? 0,
          phone: body.phone ?? null, whatsapp: body.whatsapp ?? null,
          instagram: body.instagram ?? null, website: body.website ?? null,
          logo_url: body.logoUrl ?? null, banner_url: body.bannerUrl ?? null,
          service_types: body.serviceTypes ?? [], brands: body.brands ?? [],
          opening_hours: body.openingHours ?? null, provider_type: body.providerType ?? "oficina",
          owner_user_id: appUserId, plan: "free",
          subscription_status: adminPublish ? "active" : "pending",
          is_admin_created: adminPublish,
          admin_approved: adminPublish,
          ...(adminPublish ? { admin_approved_at: new Date().toISOString() } : {}),
        };
        const { data, error } = await supabaseAdmin.from("workshops").insert(insert).select("*").maybeSingle();
        if (error) return Response.json({ error: error.message }, { status: 500 });

        // Login único: ao criar a primeira oficina, promover usuário a "owner"
        // e vincular workshop_id no perfil — sem precisar de outro cadastro.
        try {
          const { data: appUser } = await supabaseAdmin
            .from("users").select("auth_user_id, workshop_id")
            .eq("id", appUserId).maybeSingle();
          if (appUser?.auth_user_id) {
            await supabaseAdmin.from("user_roles").upsert(
              { user_id: appUser.auth_user_id, role: "owner" },
              { onConflict: "user_id,role" },
            );
          }
          if (!appUser?.workshop_id && data?.id) {
            await supabaseAdmin.from("users").update({ workshop_id: data.id }).eq("id", appUserId);
          }
        } catch (e) {
          console.warn("[workshops POST] role/workshop_id sync failed:", e);
        }

        return Response.json(mapWorkshop(data));
      },
    },
  },
});
