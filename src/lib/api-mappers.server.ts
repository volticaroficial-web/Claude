// Shared row → DTO mappers used by /api routes.

export function mapWorkshop(w: any) {
  return {
    id: w.id,
    name: w.name,
    slug: w.slug,
    description: w.description,
    city: w.city,
    state: w.state,
    neighborhood: w.neighborhood,
    address: w.address,
    zipCode: w.zip_code,
    lat: w.lat,
    lng: w.lng,
    phone: w.phone,
    whatsapp: w.whatsapp,
    instagram: w.instagram,
    website: w.website,
    logoUrl: w.logo_url,
    bannerUrl: w.banner_url,
    verified: !!w.verified,
    plan: w.plan ?? "free",
    avgRating: w.avg_rating ?? 0,
    reviewCount: w.review_count ?? 0,
    viewCount: w.view_count ?? 0,
    whatsappClickCount: w.whatsapp_click_count ?? 0,
    pendingReview: !!w.pending_review,
    serviceTypes: w.service_types ?? [],
    brands: w.brands ?? [],
    openingHours: w.opening_hours,
    createdAt: w.created_at,
    providerType: w.provider_type,
    subscriptionStatus: w.subscription_status ?? "inactive",
    subscriptionExpiresAt: w.subscription_expires_at ?? null,
    mpPaymentId: w.mp_payment_id ?? null,
    isAdminCreated: !!w.is_admin_created,
    adminApproved: !!w.admin_approved,
    adminApprovedAt: w.admin_approved_at ?? null,
    adminRejectionReason: w.admin_rejection_reason ?? null,
  };
}

export function mapReview(r: any) {
  return {
    id: r.id,
    workshopId: r.workshop_id,
    authorName: r.author_name,
    // Author contact details are not public review fields.
    rating: r.rating,
    comment: r.comment,
    ownerReply: r.owner_reply,
    pending: !!r.pending,
    createdAt: r.created_at,
  };
}

export function mapLead(l: any) {
  return {
    id: l.id,
    workshopId: l.workshop_id,
    name: l.name,
    phone: l.phone,
    email: l.email,
    message: l.message,
    serviceType: l.service_type,
    status: l.status,
    createdAt: l.created_at,
  };
}

export function mapImage(i: any) {
  return {
    id: i.id,
    workshopId: i.workshop_id,
    url: i.url,
    caption: i.caption,
    createdAt: i.created_at,
  };
}
