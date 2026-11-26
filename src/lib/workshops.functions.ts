import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { mapWorkshop, mapReview, mapLead, onlyPublished } from "@/lib/workshops-mappers";

export const listWorkshops = createServerFn({ method: "GET" })
  .inputValidator((input: any) => (input ?? {}) as Record<string, any>)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin.from("workshops").select("*", { count: "exact" });
    q = onlyPublished(q as any) as any;
    if (data.city) q = q.ilike("city", `%${data.city}%`);
    if (data.state) q = q.eq("state", data.state);
    if (data.verified) q = q.eq("verified", true);
    if (data.providerType) {
      if (data.providerType === "servicos") {
        // Aggregate bucket — todos os tipos de prestador (não-oficina).
        q = q.in("provider_type", [
          "instalador_carregador",
          "instalacao_solar",
          "instalador_ar_condicionado",
          "limpeza_solar",
          "eletrica_residencial",
          "desbloqueio_multimidia",
          "servicos",
        ]);
      } else {
        q = q.eq("provider_type", data.providerType);
      }
    }
    if (data.serviceType) q = q.contains("service_types", [data.serviceType]);
    if (data.search) {
      const s = String(data.search).replace(/[%_]/g, "");
      q = q.or(`name.ilike.%${s}%,description.ilike.%${s}%,city.ilike.%${s}%`);
    }
    const limit = Number(data.limit ?? 50);
    const offset = Number(data.offset ?? 0);
    q = q.order("plan", { ascending: false })
         .order("avg_rating", { ascending: false })
         .range(offset, offset + limit - 1);
    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);
    return { workshops: (rows ?? []).map(mapWorkshop), total: count ?? rows?.length ?? 0 };
  });

export const listFeaturedWorkshops = createServerFn({ method: "GET" })
  .inputValidator((input: any) => (input ?? {}) as { limit?: number })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const limit = Number(data?.limit ?? 6);
    const { data: rows, error } = await supabaseAdmin
      .from("workshops")
      .select("*")
      .eq("admin_approved", true)
      .or("subscription_status.eq.active,is_admin_created.eq.true")
      .neq("plan", "free")
      .order("avg_rating", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (rows ?? []).map(mapWorkshop);
  });

export const getWorkshop = createServerFn({ method: "GET" })
  .inputValidator((input: { id: number }) => input)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: w }, { data: imgs }, { data: revs }, { count: leadCount }] = await Promise.all([
      supabaseAdmin.from("workshops").select("*").eq("id", data.id).maybeSingle(),
      supabaseAdmin.from("workshop_images").select("*").eq("workshop_id", data.id),
      supabaseAdmin.from("reviews").select("*").eq("workshop_id", data.id).eq("pending", false).order("created_at", { ascending: false }),
      supabaseAdmin.from("leads").select("id", { count: "exact", head: true }).eq("workshop_id", data.id),
    ]);
    if (!w) return null;
    const published = (w as any).admin_approved === true
      && ((w as any).subscription_status === "active" || (w as any).is_admin_created === true);
    if (!published) return null;
    return {
      ...mapWorkshop(w),
      images: (imgs ?? []).map((i: any) => ({ id: i.id, workshopId: i.workshop_id, url: i.url, caption: i.caption, createdAt: i.created_at })),
      reviews: (revs ?? []).map(mapReview),
      leadCount: leadCount ?? 0,
    };
  });

export const getWorkshopBySlug = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => input)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: w } = await supabaseAdmin
      .from("workshops")
      .select("id, admin_approved, subscription_status, is_admin_created")
      .eq("slug", data.slug)
      .maybeSingle();
    if (!w) return null;
    const published = (w as any).admin_approved === true
      && ((w as any).subscription_status === "active" || (w as any).is_admin_created === true);
    if (!published) return null;
    return await getWorkshop({ data: { id: (w as any).id } });
  });

export const getMarketplaceStats = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ count: totalWorkshops }, { count: verifiedWorkshops }, { count: totalReviews }, { count: totalLeads }, { data: cityRows }, { data: ratingRows }] = await Promise.all([
    onlyPublished(supabaseAdmin.from("workshops").select("id", { count: "exact", head: true }) as any),
    onlyPublished(supabaseAdmin.from("workshops").select("id", { count: "exact", head: true }) as any).eq("verified", true),
    supabaseAdmin.from("reviews").select("id", { count: "exact", head: true }).eq("pending", false),
    supabaseAdmin.from("leads").select("id", { count: "exact", head: true }),
    onlyPublished(supabaseAdmin.from("workshops").select("city") as any),
    onlyPublished(supabaseAdmin.from("workshops").select("avg_rating") as any).gt("avg_rating", 0),
  ]);
  const cities = new Set((cityRows ?? []).map((r: any) => r.city));
  const avgRating = ratingRows && ratingRows.length
    ? ratingRows.reduce((s: number, r: any) => s + Number(r.avg_rating ?? 0), 0) / ratingRows.length
    : 0;
  return {
    totalWorkshops: totalWorkshops ?? 0,
    verifiedWorkshops: verifiedWorkshops ?? 0,
    totalReviews: totalReviews ?? 0,
    totalLeads: totalLeads ?? 0,
    citiesCount: cities.size,
    avgRating: Number(avgRating.toFixed(2)),
  };
});

export const listReviews = createServerFn({ method: "GET" })
  .inputValidator((input: { workshopId: number; limit?: number; offset?: number }) => input)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const limit = data.limit ?? 50;
    const offset = data.offset ?? 0;
    const { data: rows, error } = await supabaseAdmin
      .from("reviews")
      .select("*")
      .eq("workshop_id", data.workshopId)
      .eq("pending", false)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw new Error(error.message);
    return (rows ?? []).map(mapReview);
  });

export const createReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { workshopId: number; authorName?: string; authorEmail?: string; rating: number; comment?: string }) => input)
  .handler(async ({ data, context }) => {
    if (!Number.isInteger(data.rating) || data.rating < 1 || data.rating > 5) throw new Error("Rating inválido");
    const { data: auth, error: authError } = await context.supabase.auth.getUser();
    if (authError || !auth.user?.email) throw new Error("Entre na sua conta para avaliar");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("reviews").insert({
      workshop_id: data.workshopId,
      author_name: data.authorName ?? "Anônimo",
      author_email: auth.user.email,
      rating: data.rating,
      comment: data.comment ?? null,
      pending: true,
    }).select("*, workshops(name)").single();
    if (error) throw new Error(error.message);
    // Notify admin (best-effort)
    try {
      const { notifyAdmin } = await import("./admin-notify.server");
      await notifyAdmin({
        kind: "review_created",
        title: `${data.rating}★ em ${(row as any).workshops?.name || `oficina #${data.workshopId}`}`,
        details: {
          Autor: data.authorName || "Anônimo",
          "E-mail": auth.user.email,
          Nota: data.rating,
          Comentário: data.comment || "",
        },
      });
    } catch {}
    return mapReview(row);
  });

// ------- Owner-scoped reads (auth required) -------

export const listLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { workshopId?: number; status?: string; limit?: number; offset?: number }) => input ?? {})
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("leads").select("*");
    if (data.workshopId) q = q.eq("workshop_id", data.workshopId);
    if (data.status) q = q.eq("status", data.status);
    q = q.order("created_at", { ascending: false })
         .range(data.offset ?? 0, (data.offset ?? 0) + (data.limit ?? 100) - 1);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []).map(mapLead);
  });

// ------- Writes -------

export const createWorkshop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: any) => input)
  .handler(async ({ data, context }) => {
    let { data: appUserId, error: appUserErr } = await context.supabase.rpc("current_app_user_id");
    if (appUserErr) throw new Error(appUserErr.message);
    if (!appUserId) {
      // Auto-recupera o perfil interno se ele não foi criado no cadastro.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: au } = await supabaseAdmin.auth.admin.getUserById(context.userId);
      const email = au?.user?.email;
      if (email) {
        const meta = (au!.user!.user_metadata ?? {}) as Record<string, any>;
        const { data: row } = await supabaseAdmin.from("users").upsert(
          { auth_user_id: context.userId, email, name: meta.name || meta.full_name || email.split("@")[0], email_verified: !!au!.user!.email_confirmed_at },
          { onConflict: "email" },
        ).select("id").maybeSingle();
        appUserId = (row as any)?.id ?? null;
      }
    }
    if (!appUserId) throw new Error("Perfil do usuário não encontrado. Saia e entre novamente para continuar.");

    const slug = data.slug ?? (String(data.name ?? "oficina")
      .toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") + "-" + Date.now().toString(36));
    // Administradores publicam sem cobrança.
    const { data: isAdminUser } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    const adminPublish = Boolean(isAdminUser);

    const { data: row, error } = await context.supabase.from("workshops").insert({
      name: data.name,
      slug,
      description: data.description ?? null,
      city: data.city,
      state: data.state,
      neighborhood: data.neighborhood ?? null,
      address: data.address,
      zip_code: data.zipCode ?? null,
      lat: data.lat,
      lng: data.lng,
      phone: data.phone ?? null,
      whatsapp: data.whatsapp ?? null,
      instagram: data.instagram ?? null,
      website: data.website ?? null,
      logo_url: data.logoUrl ?? null,
      banner_url: data.bannerUrl ?? null,
      service_types: data.serviceTypes ?? [],
      brands: data.brands ?? [],
      opening_hours: data.openingHours ?? null,
      provider_type: data.providerType ?? "oficina",
      owner_user_id: appUserId,
      plan: "free",
      subscription_status: adminPublish ? "active" : "pending",
      is_admin_created: adminPublish,
      admin_approved: adminPublish ? true : undefined,
    }).select("*").single();
    if (error) throw new Error(error.message);

    try {
      await context.supabase.from("user_roles").upsert(
        { user_id: context.userId, role: "owner" },
        { onConflict: "user_id,role" },
      );
      const { data: profile } = await context.supabase
        .from("users")
        .select("workshop_id")
        .eq("id", appUserId)
        .maybeSingle();
      if (!profile?.workshop_id) {
        await context.supabase.from("users").update({ workshop_id: row.id }).eq("id", appUserId);
      }
    } catch (e) {
      console.warn("[createWorkshop] role/workshop_id sync failed:", e);
    }

    // Notify admin + send reminder to owner (best-effort)
    try {
      const { data: userData } = await context.supabase.auth.getUser();
      const ownerEmail = userData.user?.email;
      const ownerName = userData.user?.user_metadata?.name || ownerEmail?.split("@")[0];
      const { notifyAdmin, sendPaymentReminder } = await import("./admin-notify.server");
      await notifyAdmin({
        kind: "workshop_created",
        title: data.name,
        details: {
          Tipo: (await import("@/lib/provider-types")).providerMeta(data.providerType).label,
          Cidade: `${data.city}/${data.state}`,
          Telefone: data.phone || "",
          WhatsApp: data.whatsapp || "",
          Proprietário: ownerName || "",
          "E-mail": ownerEmail || "",
        },
      });
      if (ownerEmail) {
        await sendPaymentReminder({
          to: ownerEmail,
          name: ownerName,
          workshopName: data.name,
          resumeUrl: `https://hub.volticar.com.br/cadastrar-oficina?workshopId=${row.id}`,
        });
      }
    } catch {}
    return mapWorkshop(row);
  });

// ------- Acceleration tests -------

function mapAccel(r: any) {
  return {
    id: r.id,
    vehicleId: r.vehicle_id,
    vehicleDisplay: r.vehicle_display,
    timeSeconds: Number(r.time_seconds),
    gpsAccuracy: r.gps_accuracy != null ? Number(r.gps_accuracy) : null,
    createdAt: r.created_at,
  };
}

export const getAccelerationRanking = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("acceleration_tests")
    .select("*")
    .order("time_seconds", { ascending: true })
    .limit(500);
  if (error) throw new Error(error.message);
  // Keep only the best (lowest) time per vehicle model (vehicle_display, case-insensitive)
  const seen = new Set<string>();
  const unique: any[] = [];
  for (const r of data ?? []) {
    const key = String(r.vehicle_display ?? "").trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(r);
    if (unique.length >= 50) break;
  }
  return unique.map((r, i) => ({ position: i + 1, ...mapAccel(r) }));
});

export const listMyAccelerationTests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: u } = await context.supabase.from("users").select("id").maybeSingle();
    if (!u) return [];
    const { data, error } = await context.supabase
      .from("acceleration_tests")
      .select("*")
      .eq("user_id", (u as any).id)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapAccel);
  });

export const createAccelerationTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { vehicleId?: number | null; vehicleDisplay: string; timeSeconds: number; gpsAccuracy?: number | null }) => input)
  .handler(async ({ data, context }) => {
    const { data: u } = await context.supabase.from("users").select("id").maybeSingle();
    const { data: row, error } = await context.supabase.from("acceleration_tests").insert({
      user_id: (u as any)?.id ?? null,
      vehicle_id: data.vehicleId ?? null,
      vehicle_display: data.vehicleDisplay,
      time_seconds: data.timeSeconds,
      gps_accuracy: data.gpsAccuracy ?? null,
    }).select("*").single();
    if (error) throw new Error(error.message);
    return mapAccel(row);
  });
