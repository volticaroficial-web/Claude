/** Mappers e filtros compartilhados (fora do módulo de server functions
 * para não serem removidos pelo split de código do TanStack Start). */
// ------- Row → DTO mappers (snake_case → camelCase) -------

export function mapWorkshop(r: any) {
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    city: r.city,
    state: r.state,
    neighborhood: r.neighborhood,
    address: r.address,
    zipCode: r.zip_code,
    lat: r.lat,
    lng: r.lng,
    phone: r.phone,
    whatsapp: r.whatsapp,
    instagram: r.instagram,
    website: r.website,
    logoUrl: r.logo_url,
    bannerUrl: r.banner_url,
    verified: r.verified,
    plan: r.plan,
    avgRating: r.avg_rating ?? 0,
    reviewCount: r.review_count ?? 0,
    viewCount: r.view_count ?? 0,
    whatsappClickCount: r.whatsapp_click_count ?? 0,
    pendingReview: r.pending_review ?? false,
    serviceTypes: r.service_types ?? [],
    brands: r.brands ?? [],
    openingHours: r.opening_hours,
    providerType: r.provider_type ?? "oficina",
    createdAt: r.created_at,
  };
}

export function mapReview(r: any) {
  return {
    id: r.id,
    workshopId: r.workshop_id,
    authorName: r.author_name,
    // The author's email is private; public reviews do not expose it.
    rating: r.rating,
    comment: r.comment,
    ownerReply: r.owner_reply,
    createdAt: r.created_at,
  };
}

export function mapLead(r: any) {
  return {
    id: r.id,
    workshopId: r.workshop_id,
    name: r.name,
    phone: r.phone,
    email: r.email,
    message: r.message,
    serviceType: r.service_type,
    status: r.status,
    createdAt: r.created_at,
  };
}

// ------- Public reads (use admin client server-side, project safe columns) -------

// Visibilidade pública: só aparece quem foi aprovado pelo admin E tem plano
// ativo (pagamento aprovado) ou foi criado pelo próprio admin.
export function onlyPublished<T extends { eq: any; or: any }>(q: T): T {
  return (q as any).eq("admin_approved", true)
    .or("subscription_status.eq.active,is_admin_created.eq.true") as T;
}

