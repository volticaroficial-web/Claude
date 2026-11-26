import { createFileRoute } from "@tanstack/react-router";

async function requireAdmin(request: Request) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return { ok: false as const, res: new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }) };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: userRes, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !userRes?.user) return { ok: false as const, res: new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }) };
  const uid = userRes.user.id;
  const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", uid);
  const isAdmin = (roles || []).some((r: any) => r.role === "admin");
  if (!isAdmin) return { ok: false as const, res: new Response(JSON.stringify({ error: "forbidden" }), { status: 403 }) };
  return { ok: true as const, sb: supabaseAdmin, userId: uid };
}

function j(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

function csvCell(value: unknown) {
  const raw = value == null ? "" : String(value);
  return `"${raw.replace(/"/g, '""')}"`;
}

function paidDateValue(p: any): number {
  const raw = p.paid_at || p.created_at;
  const ts = raw ? new Date(raw).getTime() : 0;
  return Number.isFinite(ts) ? ts : 0;
}

// Brasil não observa horário de verão desde 2019 → offset fixo UTC-3.
const BR_OFFSET_MS = 3 * 3600_000;

function brStartOfDay(ts: number): number {
  const d = new Date(ts - BR_OFFSET_MS);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + BR_OFFSET_MS;
}

function brStartOfMonth(ts: number): number {
  const d = new Date(ts - BR_OFFSET_MS);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) + BR_OFFSET_MS;
}

function brDateISO(ts: number): string {
  return new Date(ts - BR_OFFSET_MS).toISOString().slice(0, 10);
}

function normalizeStatus(status: unknown): string {
  return String(status || "").toLowerCase();
}

function isApprovedPayment(p: any): boolean {
  const status = normalizeStatus(p.status);
  return status === "approved" || status === "completed" || status === "processing";
}

function isPendingPayment(p: any): boolean {
  const status = normalizeStatus(p.status);
  return status === "pending" || status === "in_process" || status === "authorized" || status === "on-hold";
}

function isRejectedPayment(p: any): boolean {
  const status = normalizeStatus(p.status);
  return status === "rejected" || status === "cancelled" || status === "canceled" || status === "refunded" || status === "failed";
}

function paymentSource(p: any): string {
  const source = String(p.source || "").toLowerCase();
  const entity = String(p.entity_ref || "").toLowerCase();
  const mpId = String(p.mp_payment_id || "").toLowerCase();
  if (source === "woocommerce" || entity.startsWith("wc-") || entity.startsWith("pecas:") || entity.startsWith("veiculos:") || mpId.startsWith("wc:")) return "woocommerce";
  if (source === "donation" || entity.startsWith("donation:")) return "donation";
  if (source === "report" || entity.startsWith("vehicle_report:") || entity.startsWith("report_")) return "report";
  if (source === "workshop" || p.workshop_id) return "workshop";
  // Aceita histórico com prefixo underscore: workshop_29 / workshop-29
  if (/^workshop[_:-]\d+$/.test(entity)) return "workshop";
  return source || "other";
}

// Classificados = anúncios de veículos (subset de woocommerce).
// Peças usariam prefixo `pecas:`; hoje todos os WC-* e veiculos:* são anúncios.
function isClassifiedPayment(p: any): boolean {
  if (paymentSource(p) !== "woocommerce") return false;
  const entity = String(p.entity_ref || "").toLowerCase();
  const mpId = String(p.mp_payment_id || "").toLowerCase();
  const desc = String(p.description || "").toLowerCase();
  if (entity.startsWith("pecas:") || mpId.startsWith("wc:pecas:")) return false;
  if (entity.startsWith("veiculos:") || mpId.startsWith("wc:veiculos:")) return true;
  if (/^wc-\d+$/.test(entity)) return true;
  if (desc.includes("compradores")) return true;
  return false;
}

function woocommerceOrderKey(p: any): string | null {
  if (paymentSource(p) !== "woocommerce") return null;
  const entity = String(p.entity_ref || "").toLowerCase().trim();
  const mpId = String(p.mp_payment_id || "").toLowerCase().trim();
  const wcEntity = entity.match(/^wc-(\d+)$/);
  if (wcEntity) return `woocommerce:${wcEntity[1]}`;
  const storeEntity = entity.match(/^(pecas|veiculos):(\d+)$/);
  if (storeEntity) return `woocommerce:${storeEntity[2]}`;
  const wcInternal = mpId.match(/^wc:(pecas|veiculos):(\d+)$/);
  if (wcInternal) return `woocommerce:${wcInternal[2]}`;
  return null;
}

function hasProviderPaymentId(p: any): boolean {
  return /^\d+$/.test(String(p.mp_payment_id || ""));
}

function mergePaymentRows(a: any, b: any) {
  const base = hasProviderPaymentId(a) || !hasProviderPaymentId(b) ? { ...a } : { ...b };
  const other = base.id === a.id ? b : a;
  const fallbackFields = ["payer_name", "payer_email", "description", "method", "paid_at", "created_at", "source", "entity_ref", "workshop_id"];
  for (const field of fallbackFields) {
    if ((base[field] == null || base[field] === "") && other[field] != null && other[field] !== "") {
      base[field] = other[field];
    }
  }
  if (!hasProviderPaymentId(base) && hasProviderPaymentId(other)) base.mp_payment_id = other.mp_payment_id;
  if ((base.amount_cents == null || Number(base.amount_cents) === 0) && other.amount_cents != null) base.amount_cents = other.amount_cents;
  if (!isApprovedPayment(base) && isApprovedPayment(other)) base.status = other.status;
  return base;
}

function dedupePaymentRows(rows: any[]) {
  const byKey = new Map<string, any>();
  const out: any[] = [];
  for (const row of rows) {
    const key = woocommerceOrderKey(row);
    if (!key) {
      out.push(row);
      continue;
    }
    const existing = byKey.get(key);
    if (!existing) {
      const copy = { ...row };
      byKey.set(key, copy);
      out.push(copy);
      continue;
    }
    const merged = mergePaymentRows(existing, row);
    byKey.set(key, merged);
    const idx = out.indexOf(existing);
    if (idx >= 0) out[idx] = merged;
  }
  return out.sort((a, b) => paidDateValue(b) - paidDateValue(a));
}

async function fetchAllPayments(sb: any, select: string, applyFilters?: (q: any) => any) {
  const pageSize = 1000;
  let from = 0;
  const rows: any[] = [];
  while (true) {
    let q = sb.from("payments").select(select).range(from, from + pageSize - 1);
    if (applyFilters) q = applyFilters(q);
    const { data, error } = await q;
    if (error) throw error;
    const batch = data || [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

function filterPaymentRows(rows: any[], sp: URLSearchParams) {
  const status = sp.get("status");
  const source = sp.get("source");
  const dateFrom = sp.get("dateFrom");
  const dateTo = sp.get("dateTo");
  const search = (sp.get("search") || "").trim().toLowerCase();
  const fromTs = dateFrom ? new Date(dateFrom).getTime() : null;
  const toTs = dateTo ? new Date(dateTo).getTime() : null;

  return rows.filter((p) => {
    if (status && status !== "all") {
      if (status === "approved" && !isApprovedPayment(p)) return false;
      if (status === "pending" && !isPendingPayment(p)) return false;
      if (status === "rejected" && !isRejectedPayment(p)) return false;
    }
    if (source && source !== "all" && paymentSource(p) !== source) return false;
    const dateTs = paidDateValue(p);
    if (fromTs != null && dateTs < fromTs) return false;
    if (toTs != null && dateTs > toTs) return false;
    if (search) {
      const haystack = [
        p.mp_payment_id,
        p.payer_name,
        p.payer_email,
        p.description,
        p.entity_ref,
        p.workshops?.name,
        p.workshops?.city,
        p.workshops?.state,
      ].filter(Boolean).join(" ").toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

function mapPayment(p: any) {
  const source = paymentSource(p);
  const entity = String(p.entity_ref || "");
  const reportId = entity.startsWith("vehicle_report:") ? entity.slice("vehicle_report:".length) : null;
  const donationId = entity.startsWith("donation:") ? entity.slice("donation:".length) : null;
  const description = p.description || (source === "donation" ? "Apoio VoltiCar" : source === "report" ? "Consulta de placa" : source === "woocommerce" ? "Venda Loja VoltiCar" : null);
  return {
    id: p.id,
    workshopId: p.workshop_id,
    mpPaymentId: p.mp_payment_id,
    status: p.status,
    amountCents: p.amount_cents,
    method: p.method,
    payerName: p.payer_name,
    payerEmail: p.payer_email,
    description,
    paidAt: p.paid_at,
    createdAt: p.created_at,
    workshopName: p.workshops?.name || null,
    workshopCity: p.workshops?.city || null,
    workshopState: p.workshops?.state || null,
    workshopPhone: p.workshops?.phone || null,
    workshopPlan: p.workshops?.plan || null,
    ownerName: null,
    ownerEmail: null,
    source,
    plate: null,
    planType: source === "report" ? (reportId ? `#${reportId}` : null) : null,
    donationId,
  };
}

async function paymentsQuery(sb: any, sp: URLSearchParams, limit: number, offset: number, count = "exact") {
  let q = sb
    .from("payments")
    .select("*, workshops(id, name, city, state, phone, plan, owner_user_id)", { count })
    .order("created_at", { ascending: false });

  const status = sp.get("status");
  if (status && status !== "all") {
    if (status === "rejected") q = q.in("status", ["rejected", "cancelled", "canceled", "refunded", "failed"]);
    else q = q.eq("status", status);
  }

  const source = sp.get("source");
  if (source && source !== "all") q = q.eq("source", source);

  const dateFrom = sp.get("dateFrom");
  if (dateFrom) q = q.gte("created_at", dateFrom);

  const dateTo = sp.get("dateTo");
  if (dateTo) q = q.lte("created_at", dateTo);

  const search = (sp.get("search") || "").trim();
  if (search) {
    q = q.or(`mp_payment_id.ilike.%${search}%,payer_name.ilike.%${search}%,payer_email.ilike.%${search}%,description.ilike.%${search}%,entity_ref.ilike.%${search}%`);
  }

  return q.range(offset, offset + limit - 1);
}

async function handleGET(path: string, url: URL, sb: any) {
  const sp = url.searchParams;
  const limit = Math.min(Number(sp.get("limit") || 20), 200);
  const offset = Number(sp.get("offset") || 0);

  // ─── stats ────────────────────────────────────────────
  if (path === "stats") {
    const [workshops, users, roles, reviews, leads, payments, cs, pendingDon] = await Promise.all([
      sb.from("workshops").select("id, verified, plan, subscription_status, is_admin_created, admin_approved, city, provider_type"),
      sb.from("users").select("id, email_verified"),
      sb.from("user_roles").select("user_id, role").eq("role", "admin"),
      sb.from("reviews").select("id", { count: "exact", head: true }),
      sb.from("leads").select("id, status"),
      fetchAllPayments(sb, "status, amount_cents, paid_at, created_at, source, entity_ref, mp_payment_id, workshop_id"),
      sb.from("charging_stations").select("id, is_verified, status, is_public, city"),
      sb.from("pending_donations").select("status, amount, external_ref, updated_at, created_at"),
    ]);
    const w = workshops.data || [];
    const u = users.data || [];
    const l = leads.data || [];
    const p = dedupePaymentRows(payments || []);
    const c = cs.data || [];
    const nowMs = Date.now();
    const monthStart = brStartOfMonth(nowMs);
    const todayStart = brStartOfDay(nowMs);
    const sum = (arr: any[]) => arr.reduce((s: number, x: any) => s + (x.amount_cents || 0), 0);
    const approved = p.filter(isApprovedPayment);
    const approvedBySource = (source: string) => approved.filter((x: any) => paymentSource(x) === source);
    const donationApproved = approvedBySource("donation");
    const reportApproved = approvedBySource("report");
    const workshopApproved = approvedBySource("workshop");
    const woocommerceApproved = approvedBySource("woocommerce");
    const classifiedApproved = woocommerceApproved.filter(isClassifiedPayment);
    const classifiedRevenueToday = sum(classifiedApproved.filter((x: any) => paidDateValue(x) >= todayStart));

    // Bug 5: somar doações que só existem em pending_donations (não migradas para payments)
    const paymentDonationRefs = new Set(
      donationApproved
        .map((x: any) => String(x.entity_ref || "").toLowerCase().replace(/^donation:/, ""))
        .filter(Boolean),
    );
    const pendingDonRows = (pendingDon.data || []).filter(
      (d: any) => String(d.status || "").toLowerCase() === "approved"
          && !paymentDonationRefs.has(String(d.external_ref || "").toLowerCase()),
    );
    const pendingDonCents = pendingDonRows.reduce(
      (s: number, d: any) => s + Math.round(Number(d.amount || 0) * 100),
      0,
    );
    const donationRevenueTotal = sum(donationApproved) + pendingDonCents;
    const donationCountTotal = donationApproved.length + pendingDonRows.length;

    return j({
      workshops: {
        total: w.length,
        verified: w.filter((x: any) => x.verified).length,
        pending: w.filter((x: any) => !x.verified).length,
        pendingPayment: w.filter((x: any) => x.subscription_status === "pending").length,
        awaitingApproval: w.filter((x: any) => !x.admin_approved && (x.subscription_status === "active" || x.is_admin_created)).length,
        active: w.filter((x: any) => x.subscription_status === "active").length,
        sponsored: w.filter((x: any) => x.plan === "sponsored").length,
        premium: w.filter((x: any) => x.plan === "premium").length,
        free: w.filter((x: any) => x.plan === "free").length,
        adminCreated: w.filter((x: any) => x.is_admin_created).length,
        cities: new Set(w.map((x: any) => x.city)).size,
        oficinas: w.filter((x: any) => x.provider_type === "oficina").length,
        carregadores: w.filter((x: any) => x.provider_type === "carregador").length,
        solar: w.filter((x: any) => x.provider_type === "solar").length,
      },
      users: {
        total: u.length,
        admins: (roles.data || []).length,
        verified: u.filter((x: any) => x.email_verified).length,
      },
      reviews: { total: reviews.count || 0 },
      leads: { total: l.length, newLeads: l.filter((x: any) => x.status === "new").length },
      payments: {
        total: p.length,
        approved: approved.length,
        pending: p.filter(isPendingPayment).length,
        rejected: p.filter(isRejectedPayment).length,
        revenueTotal: sum(approved) + pendingDonCents,
        revenueMonth: sum(approved.filter((x: any) => paidDateValue(x) >= monthStart)),
        revenueToday: sum(approved.filter((x: any) => paidDateValue(x) >= todayStart)),
        donationRevenue: donationRevenueTotal,
        donationCount: donationCountTotal,
        reportRevenue: sum(reportApproved),
        reportCount: reportApproved.length,
        workshopRevenue: sum(workshopApproved),
        workshopCount: workshopApproved.length,
        woocommerceRevenue: sum(woocommerceApproved),
        woocommerceCount: woocommerceApproved.length,
        classifiedRevenue: sum(classifiedApproved),
        classifiedCount: classifiedApproved.length,
        classifiedRevenueToday,
      },
      chargingStations: {
        total: c.length,
        verified: c.filter((x: any) => x.is_verified).length,
        pending: c.filter((x: any) => !x.is_verified).length,
        public: c.filter((x: any) => x.is_public).length,
        private: c.filter((x: any) => !x.is_public).length,
        available: c.filter((x: any) => x.status === "available").length,
        cities: new Set(c.map((x: any) => x.city)).size,
      },
    });
  }

  // ─── financial ─────────────────────────────────────────
  if (path === "financial") {
    const days = Math.min(Number(sp.get("days") || 30), 365);
    const since = new Date(Date.now() - days * 86400_000).toISOString();
    const sinceTs = new Date(since).getTime();
    const data = await fetchAllPayments(sb, "status, amount_cents, method, paid_at, created_at, source, entity_ref, mp_payment_id, workshop_id");
    const approved = dedupePaymentRows((data || []).filter((p: any) => isApprovedPayment(p) && paidDateValue(p) >= sinceTs));
    const dailyMap = new Map<string, { revenue: number; count: number }>();
    const monthlyMap = new Map<string, { revenue: number; count: number }>();
    const byMethodMap = new Map<string, { revenue: number; count: number }>();
    for (const p of approved) {
      const d = brDateISO(paidDateValue(p));
      const m = d.slice(0, 7);
      const dd = dailyMap.get(d) || { revenue: 0, count: 0 };
      dd.revenue += p.amount_cents; dd.count++; dailyMap.set(d, dd);
      const mm = monthlyMap.get(m) || { revenue: 0, count: 0 };
      mm.revenue += p.amount_cents; mm.count++; monthlyMap.set(m, mm);
      const meth = p.method || "outros";
      const me = byMethodMap.get(meth) || { revenue: 0, count: 0 };
      me.revenue += p.amount_cents; me.count++; byMethodMap.set(meth, me);
    }

    // Bug 5: incluir doações que só estão em pending_donations (não migradas p/ payments)
    const { data: pendingDonData } = await sb
      .from("pending_donations")
      .select("status, amount, external_ref, updated_at, created_at")
      .eq("status", "approved");
    const approvedDonRefs = new Set(
      approved
        .filter((p: any) => paymentSource(p) === "donation")
        .map((p: any) => String(p.entity_ref || "").toLowerCase().replace(/^donation:/, "")),
    );
    for (const pd of pendingDonData || []) {
      const ref = String(pd.external_ref || "").toLowerCase();
      if (approvedDonRefs.has(ref)) continue;
      const ts = new Date(pd.updated_at || pd.created_at).getTime();
      if (!Number.isFinite(ts) || ts < sinceTs) continue;
      const cents = Math.round(Number(pd.amount || 0) * 100);
      const d = brDateISO(ts);
      const m = d.slice(0, 7);
      const dd = dailyMap.get(d) || { revenue: 0, count: 0 };
      dd.revenue += cents; dd.count++; dailyMap.set(d, dd);
      const mm = monthlyMap.get(m) || { revenue: 0, count: 0 };
      mm.revenue += cents; mm.count++; monthlyMap.set(m, mm);
      const me = byMethodMap.get("pix") || { revenue: 0, count: 0 };
      me.revenue += cents; me.count++; byMethodMap.set("pix", me);
    }

    return j({
      daily: Array.from(dailyMap.entries()).sort().map(([day, v]) => ({ day, ...v })),
      monthly: Array.from(monthlyMap.entries()).sort().map(([month, v]) => ({ month, ...v })),
      byMethod: Array.from(byMethodMap.entries()).map(([method, v]) => ({ method, ...v })),
    });
  }

  // ─── activities ────────────────────────────────────────
  if (path === "activities") {
    const lim = Math.min(Number(sp.get("limit") || 20), 100);
    const [pays, regs, rvs, lds] = await Promise.all([
      sb.from("payments").select("id, status, amount_cents, payer_name, created_at").order("created_at", { ascending: false }).limit(lim),
      sb.from("workshops").select("id, name, created_at").order("created_at", { ascending: false }).limit(lim),
      sb.from("reviews").select("id, rating, author_name, created_at").order("created_at", { ascending: false }).limit(lim),
      sb.from("leads").select("id, name, created_at").order("created_at", { ascending: false }).limit(lim),
    ]);
    const items: any[] = [];
    (pays.data || []).forEach((x: any) => items.push({ type: "payment", id: x.id, title: `Pagamento ${x.status}`, subtitle: x.payer_name || "", amount: x.amount_cents, at: x.created_at }));
    (regs.data || []).forEach((x: any) => items.push({ type: "workshop", id: x.id, title: "Novo prestador", subtitle: x.name, at: x.created_at }));
    (rvs.data || []).forEach((x: any) => items.push({ type: "review", id: x.id, title: `Avaliação ${x.rating}★`, subtitle: x.author_name, at: x.created_at }));
    (lds.data || []).forEach((x: any) => items.push({ type: "lead", id: x.id, title: "Novo lead", subtitle: x.name, at: x.created_at }));
    items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    return j({ activities: items.slice(0, lim) });
  }

  // ─── workshops list ────────────────────────────────────
  if (path === "workshops") {
    const search = sp.get("search") || "";
    let q = sb.from("workshops").select("*, users!workshops_owner_user_id_fkey(id, name, email, email_verified)", { count: "exact" }).order("created_at", { ascending: false });
    if (search) q = q.ilike("name", `%${search}%`);
    const plan = sp.get("plan"); if (plan && plan !== "all") q = q.eq("plan", plan);
    const provider = sp.get("providerType"); if (provider && provider !== "all") q = q.eq("provider_type", provider);
    const approval = sp.get("approval");
    if (approval === "awaiting") {
      // Aguardando aprovação do admin: pagamento OK ou criado pelo admin, mas ainda não aprovado.
      q = q.eq("admin_approved", false).or("subscription_status.eq.active,is_admin_created.eq.true");
    } else if (approval === "approved") {
      q = q.eq("admin_approved", true);
    } else if (approval === "rejected") {
      q = q.eq("admin_approved", false).not("admin_rejection_reason", "is", null);
    }
    const { data, count } = await q.range(offset, offset + limit - 1);
    const ids = (data || []).map((w: any) => w.id);
    const latestPayments = new Map<number, any>();
    if (ids.length) {
      const { data: pays } = await sb.from("payments").select("workshop_id, status, mp_payment_id, amount_cents, paid_at, created_at").in("workshop_id", ids).order("created_at", { ascending: false });
      for (const p of pays || []) if (!latestPayments.has((p as any).workshop_id)) latestPayments.set((p as any).workshop_id, p);
    }
    return j({ workshops: (data || []).map((w: any) => ({
      ...mapWorkshop(w),
      owner: w.users ? { id: w.users.id, name: w.users.name, email: w.users.email, emailVerified: w.users.email_verified } : null,
      latestPayment: latestPayments.get(w.id) ? {
        status: latestPayments.get(w.id).status,
        mpPaymentId: latestPayments.get(w.id).mp_payment_id,
        amountCents: latestPayments.get(w.id).amount_cents,
        paidAt: latestPayments.get(w.id).paid_at,
      } : null,
    })), total: count || 0 });
  }

  // ─── users list ────────────────────────────────────────
  if (path === "users") {
    const search = sp.get("search") || "";
    let q = sb.from("users").select("*, workshops:workshops!users_workshop_id_fk(name, slug)", { count: "exact" }).order("created_at", { ascending: false });
    if (search) q = q.or(`email.ilike.%${search}%,name.ilike.%${search}%`);
    const { data, count } = await q.range(offset, offset + limit - 1);
    const ids = (data || []).map((u: any) => u.auth_user_id).filter(Boolean);
    const { data: roles } = ids.length ? await sb.from("user_roles").select("user_id, role").in("user_id", ids) : { data: [] as any[] };
    const roleMap = new Map<string, string>();
    (roles || []).forEach((r: any) => roleMap.set(r.user_id, r.role));
    return j({
      users: (data || []).map((u: any) => ({
        id: u.id, name: u.name, email: u.email,
        role: roleMap.get(u.auth_user_id) || "user",
        emailVerified: u.email_verified, workshopId: u.workshop_id,
        createdAt: u.created_at,
        workshopName: u.workshops?.name || null,
        workshopSlug: u.workshops?.slug || null,
      })),
      total: count || 0,
    });
  }

  // ─── garage users ──────────────────────────────────────
  if (path === "garage/users") {
    const search = sp.get("search") || "";
    const page = Math.max(1, Number(sp.get("page") || 1));
    const pageLimit = Math.min(Number(sp.get("limit") || 20), 100);
    const off = (page - 1) * pageLimit;
    let q = sb.from("users").select("id, name, email, email_verified, created_at", { count: "exact" }).order("created_at", { ascending: false });
    if (search) q = q.or(`email.ilike.%${search}%,name.ilike.%${search}%`);
    const { data, count } = await q.range(off, off + pageLimit - 1);
    const userIds = (data || []).map((u: any) => u.id);
    const { data: vehicles } = userIds.length
      ? await sb.from("user_vehicles").select("id, user_id, license_plate, nickname, brand_text, model_text, color, is_default, purchase_year").in("user_id", userIds)
      : { data: [] as any[] };
    const byUser = new Map<number, any[]>();
    (vehicles || []).forEach((v: any) => {
      const arr = byUser.get(v.user_id) || [];
      arr.push({ id: v.id, plate: v.license_plate, nickname: v.nickname, brand: v.brand_text, model: v.model_text, year: v.purchase_year, color: v.color, isDefault: v.is_default });
      byUser.set(v.user_id, arr);
    });
    return j({
      users: (data || []).map((u: any) => ({
        id: u.id, name: u.name, email: u.email, verified: u.email_verified, createdAt: u.created_at,
        vehicles: byUser.get(u.id) || [],
      })),
      total: count || 0,
    });
  }

  // ─── payments ──────────────────────────────────────────
  if (path === "payments/export") {
    const allRows = await fetchAllPayments(sb, "*, workshops(id, name, city, state, phone, plan, owner_user_id)");
    const rows = dedupePaymentRows(filterPaymentRows(allRows, sp)).slice(0, 5000).map(mapPayment);
    const header = ["Tipo", "Descrição", "Pagador", "Email", "Método", "Valor", "Status", "ID MP", "Data"];
    const csv = [
      header.map(csvCell).join(","),
      ...rows.map((p: any) => [
        p.source,
        p.source === "workshop" ? p.workshopName : p.description,
        p.payerName,
        p.payerEmail,
        p.method,
        (p.amountCents / 100).toFixed(2),
        p.status,
        p.mpPaymentId,
        p.paidAt || p.createdAt,
      ].map(csvCell).join(",")),
    ].join("\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="pagamentos-volticar.csv"`,
      },
    });
  }

  if (path === "payments") {
    const allRows = await fetchAllPayments(sb, "*, workshops(id, name, city, state, phone, plan, owner_user_id)");
    const filtered = dedupePaymentRows(filterPaymentRows(allRows, sp));
    const rows = filtered.slice(offset, offset + limit);
    return j({
      payments: rows.map(mapPayment),
      total: filtered.length,
    });
  }

  // ─── leads ─────────────────────────────────────────────
  if (path === "leads") {
    const { data, count } = await sb.from("leads").select("*, workshops(name)", { count: "exact" }).order("created_at", { ascending: false }).range(offset, offset + limit - 1);
    return j({
      leads: (data || []).map((l: any) => ({
        id: l.id, workshopId: l.workshop_id, name: l.name, phone: l.phone, email: l.email,
        serviceType: l.service_type, status: l.status, createdAt: l.created_at,
        workshopName: l.workshops?.name || null,
      })),
      total: count || 0,
    });
  }

  // ─── reviews ───────────────────────────────────────────
  if (path === "reviews") {
    const pendingOnly = sp.get("pendingOnly") === "true";
    let q = sb.from("reviews").select("*, workshops(name, slug)", { count: "exact" }).order("created_at", { ascending: false });
    if (pendingOnly) q = q.eq("pending", true);
    const { data, count } = await q.range(offset, offset + limit - 1);
    return j({
      reviews: (data || []).map((r: any) => ({
        id: r.id, workshopId: r.workshop_id, authorName: r.author_name, authorEmail: r.author_email,
        rating: r.rating, comment: r.comment, pending: r.pending, createdAt: r.created_at,
        workshopName: r.workshops?.name || null, workshopSlug: r.workshops?.slug || null,
      })),
      total: count || 0,
    });
  }

  // ─── charging stations ─────────────────────────────────
  if (path === "charging-stations") {
    let q = sb.from("charging_stations").select("*", { count: "exact" }).order("created_at", { ascending: false });
    const search = sp.get("search"); if (search) q = q.or(`name.ilike.%${search}%,address.ilike.%${search}%`);
    const st = sp.get("status"); if (st && st !== "all") q = q.eq("status", st);
    const vf = sp.get("verified"); if (vf === "true") q = q.eq("is_verified", true); else if (vf === "false") q = q.eq("is_verified", false);
    const cy = sp.get("city"); if (cy) q = q.eq("city", cy);
    const { data, count } = await q.range(offset, offset + limit - 1);
    const { data: allCities } = await sb.from("charging_stations").select("city");
    const cities = Array.from(new Set((allCities || []).map((r: any) => r.city).filter(Boolean))).sort();
    const items = (data || []).map((r: any) => ({
      id: r.id, name: r.name, description: r.description,
      lat: r.lat, lng: r.lng, address: r.address, city: r.city, state: r.state,
      powerKw: r.power_kw, connectorType: r.connector_type,
      priceType: r.price_type, pricePerKwh: r.price_per_kwh, pricePerHour: r.price_per_hour,
      status: r.status, hours: r.hours,
      isVerified: r.is_verified, isPublic: r.is_public,
      submittedBy: r.submitted_by, submittedByType: r.submitted_by_type,
      workshopId: r.workshop_id, phone: r.phone, whatsapp: r.whatsapp,
      createdAt: r.created_at, updatedAt: r.updated_at,
    }));
    return j({ items, total: count || 0, cities });
  }
  if (path === "charging-stations/stats") {
    const { data } = await sb.from("charging_stations").select("is_verified, status, is_public, city, connector_type");
    const c = data || [];
    const cityCounts = new Map<string, number>();
    const connCounts = new Map<string, number>();
    for (const x of c as any[]) {
      if (x.city) cityCounts.set(x.city, (cityCounts.get(x.city) || 0) + 1);
      if (x.connector_type) connCounts.set(x.connector_type, (connCounts.get(x.connector_type) || 0) + 1);
    }
    return j({
      total: c.length,
      verified: c.filter((x: any) => x.is_verified).length,
      pending: c.filter((x: any) => !x.is_verified).length,
      public: c.filter((x: any) => x.is_public).length,
      private: c.filter((x: any) => !x.is_public).length,
      available: c.filter((x: any) => x.status === "available").length,
      cities: new Set(c.map((x: any) => x.city).filter(Boolean)).size,
      byCity: Array.from(cityCounts.entries()).map(([city, count]) => ({ city, count })).sort((a, b) => b.count - a.count),
      byConnector: Array.from(connCounts.entries()).map(([connector, count]) => ({ connector, count })).sort((a, b) => b.count - a.count),
    });
  }
  if (path === "charging-station-reviews") {
    let q = sb.from("charging_station_reviews").select("*, charging_stations(name)", { count: "exact" });
    const status = sp.get("status");
    if (status && ["pending", "approved", "rejected"].includes(status)) q = q.eq("status", status);
    const { data, count } = await q.order("created_at", { ascending: false }).range(offset, offset + limit - 1);
    return j({ reviews: (data || []).map((r: any) => ({
      id: r.id, stationId: r.station_id, stationName: r.charging_stations?.name,
      userId: r.user_id, rating: r.rating, comment: r.comment, status: r.status,
      hasDefect: r.has_defect, defectType: r.defect_type, createdAt: r.created_at,
    })), total: count || 0 });
  }

  // ─── classified vehicles ───────────────────────────────
  if (path === "classified-vehicles") {
    try {
      const { vehicaFetch, mapVehicaToVeiculo } = await import("@/lib/vehica.server");
      const data = await vehicaFetch({ per_page: limit });
      return j({ vehicles: (data.results || []).map(mapVehicaToVeiculo), total: data.resultsCount ?? 0 });
    } catch (e: any) { return j({ vehicles: [], total: 0, error: e?.message }); }
  }

  // ─── reports ───────────────────────────────────────────
  if (path === "reports") {
    const { data, count } = await sb.from("vehicle_reports").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(offset, offset + limit - 1);
    const reports = (data || []).map((r: any) => ({
      id: r.id, plate: r.plate, email: r.email, planType: r.plan_type, status: r.status,
      consultarPlacaTipo: r.consultar_placa_tipo, protocolo: r.protocolo, createdAt: r.created_at,
      userName: null, userEmail: r.email,
      emailSentAt: r.email_sent_at, errorMessage: r.error_message,
    }));
    return j({ reports, total: count || 0 });
  }

  // ─── plans ─────────────────────────────────────────────
  if (path === "plans") {
    return j({ plans: [
      { id: "free", name: "Free", priceCents: 0 },
      { id: "premium", name: "Premium", priceCents: 4990 },
      { id: "sponsored", name: "Patrocinado", priceCents: 9990 },
    ]});
  }

  // ─── ai stats ──────────────────────────────────────────
  if (path === "ai/stats") {
    return j({ totalRequests: 0, totalTokens: 0, byModel: [] });
  }

  // ─── notifications ─────────────────────────────────────
  if (path === "notifications") {
    const { data, count } = await sb.from("notifications").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(offset, offset + limit - 1);
    return j({ notifications: data || [], total: count || 0 });
  }
  if (path.startsWith("notifications/") && path.endsWith("/logs")) {
    const id = Number(path.split("/")[1]);
    const { data } = await sb.from("notification_logs").select("*").eq("notification_id", id).order("created_at", { ascending: false });
    return j({ logs: data || [] });
  }

  // ─── permissions ───────────────────────────────────────
  if (path === "permissions") {
    const { data } = await sb.from("user_roles").select("user_id, role");
    return j({ roles: data || [] });
  }

  // ─── workshop images ───────────────────────────────────
  const wsImg = path.match(/^workshops\/(\d+)\/images$/);
  if (wsImg) {
    const wid = Number(wsImg[1]);
    const { data } = await sb.from("workshop_images").select("*").eq("workshop_id", wid).order("created_at", { ascending: false });
    return j((data || []).map((i: any) => ({ id: i.id, workshopId: i.workshop_id, url: i.url, caption: i.caption, createdAt: i.created_at })));
  }

  return new Response(JSON.stringify({ error: "not found", path }), { status: 404, headers: { "Content-Type": "application/json" } });
}

function mapWorkshop(w: any) {
  return {
    id: w.id, name: w.name, slug: w.slug, city: w.city, state: w.state,
    address: w.address, neighborhood: w.neighborhood, zipCode: w.zip_code,
    lat: w.lat, lng: w.lng,
    phone: w.phone, whatsapp: w.whatsapp, instagram: w.instagram, website: w.website,
    logoUrl: w.logo_url, bannerUrl: w.banner_url,
    description: w.description,
    verified: w.verified, plan: w.plan, subscriptionStatus: w.subscription_status,
    subscriptionExpiresAt: w.subscription_expires_at,
    isAdminCreated: w.is_admin_created,
    adminApproved: !!w.admin_approved,
    adminApprovedAt: w.admin_approved_at,
    adminRejectionReason: w.admin_rejection_reason,
    avgRating: w.avg_rating, reviewCount: w.review_count,
    serviceTypes: w.service_types || [], brands: w.brands || [], openingHours: w.opening_hours,
    createdAt: w.created_at,
    providerType: w.provider_type,
    owner: null, latestPayment: null,
  };
}

async function handleMutate(method: "PATCH" | "POST" | "DELETE", path: string, body: any, sb: any) {
  // ── Reviews (workshop) ──────────────────────────────────
  let m = path.match(/^reviews\/(\d+)\/approve$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    try {
      const { moderateReview } = await import("@/lib/review-moderation.server");
      return j(await moderateReview(sb, "workshop", id, "approve"));
    } catch (e) { return j({ error: e instanceof Error ? e.message : "Erro ao aprovar avaliação" }, 400); }
  }
  m = path.match(/^reviews\/(\d+)$/);
  if (m && method === "DELETE") {
    const id = Number(m[1]);
    const { error } = await sb.from("reviews").delete().eq("id", id);
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true });
  }

  // ── Charging station reviews (approve/reject) ───────────
  m = path.match(/^charging-station-reviews\/(\d+)$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    if (!["approve", "reject"].includes(body?.action)) return j({ error: "Ação inválida" }, 400);
    try {
      const { moderateReview } = await import("@/lib/review-moderation.server");
      return j(await moderateReview(sb, "station", id, body.action));
    } catch (e) { return j({ error: e instanceof Error ? e.message : "Erro ao moderar avaliação" }, 400); }
  }

  // ── Charging stations ───────────────────────────────────
  m = path.match(/^charging-stations\/(\d+)\/verify$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    // Busca dados antes de aprovar (pra saber o dono e mandar e-mail).
    const { data: cs } = await sb
      .from("charging_stations")
      .select("id, name, city, state, address, connector_type, power_kw, submitted_by, is_verified")
      .eq("id", id)
      .maybeSingle();
    const { error } = await sb.from("charging_stations").update({ is_verified: true }).eq("id", id);
    if (error) return j({ error: error.message }, 400);
    // E-mail de aprovação ao dono (best-effort, só se ainda não estava verificado).
    if (cs && !cs.is_verified && cs.submitted_by) {
      try {
        const { data: authUser } = await sb.auth.admin.getUserById(cs.submitted_by);
        const email = authUser?.user?.email;
        if (email) {
          const [{ sendMail }, { brandedEmail, HUB_URL }] = await Promise.all([
            import("@/lib/email.server"),
            import("@/lib/email-layout.server"),
          ]);
          const html = brandedEmail({
            heading: "Eletroposto aprovado 🎉",
            greeting: `Olá!`,
            intro: `Ótima notícia: seu eletroposto <strong>${cs.name}</strong> foi <strong>aprovado</strong> pela equipe VoltiCar e já está publicado no Mapa de Recarga.`,
            rows: {
              Local: cs.name,
              Endereço: cs.address,
              Cidade: `${cs.city}/${cs.state}`,
              Conector: cs.connector_type,
              Potência: `${cs.power_kw} kW`,
            },
            contentHtml: `<p style="margin:0;color:#334155;font-size:14px;line-height:1.7">Obrigado por contribuir com a comunidade elétrica brasileira. Outros motoristas já podem encontrar seu ponto de recarga.</p>`,
            cta: { label: "Ver no mapa", url: `${HUB_URL}/mapa-recarga` },
          });
          await sendMail({ to: email, subject: "VoltiCar — Seu eletroposto foi aprovado ⚡", html, label: `station_approved_${id}` });
        }
      } catch (e) { console.warn("station approve email failed", e); }
    }
    return j({ ok: true });
  }
  m = path.match(/^charging-stations\/(\d+)\/status$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    const upd: any = {};
    if (body?.status) upd.status = body.status;
    if (body?.isPublic !== undefined) upd.is_public = !!body.isPublic;
    const { error } = await sb.from("charging_stations").update(upd).eq("id", id);
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true });
  }
  m = path.match(/^charging-stations\/(\d+)$/);
  if (m && method === "DELETE") {
    const id = Number(m[1]);
    const { error } = await sb.from("charging_stations").delete().eq("id", id);
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true });
  }

  // ── Workshops ───────────────────────────────────────────
  m = path.match(/^workshops\/(\d+)\/toggle-active$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    const { data: cur } = await sb.from("workshops").select("verified").eq("id", id).maybeSingle();
    const next = !(cur?.verified ?? false);
    const { error } = await sb.from("workshops").update({ verified: next }).eq("id", id);
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true, verified: next });
  }
  m = path.match(/^workshops\/(\d+)$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    const allowed = ["name","slug","city","state","address","neighborhood","zip_code","lat","lng","phone","whatsapp","instagram","website","logo_url","banner_url","description","verified","plan","subscription_status","provider_type","service_types","brands","opening_hours"];
    const upd: any = {};
    for (const k of Object.keys(body || {})) {
      const snake = k.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
      if (allowed.includes(snake)) upd[snake] = body[k];
      else if (allowed.includes(k)) upd[k] = body[k];
    }
    if (!Object.keys(upd).length) return j({ ok: true });
    const { error } = await sb.from("workshops").update(upd).eq("id", id);
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true });
  }
  // ── Approve / Reject anúncio (oficina/serviço) ─────────
  m = path.match(/^workshops\/(\d+)\/approve$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    const { error } = await sb.from("workshops").update({
      admin_approved: true,
      admin_approved_at: new Date().toISOString(),
      admin_rejection_reason: null,
      pending_review: false,
      verified: true,
    }).eq("id", id);
    if (error) return j({ error: error.message }, 400);
    try {
      const { data: ws } = await sb.from("workshops")
        .select("name, slug, owner_user_id").eq("id", id).maybeSingle();
      if (ws?.owner_user_id) {
        const { data: owner } = await sb.from("users")
          .select("email, name").eq("id", ws.owner_user_id).maybeSingle();
        if (owner?.email) {
          const { sendWorkshopApprovalEmail } = await import("@/lib/branded-notifications.server");
          await sendWorkshopApprovalEmail({
            to: owner.email, ownerName: owner.name,
            workshopName: ws.name ?? "sua oficina", workshopSlug: ws.slug,
            approved: true,
          });
        }
      }
    } catch (e) { console.error("[admin approve] email failed:", e); }
    return j({ ok: true });
  }
  m = path.match(/^workshops\/(\d+)\/reject$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    const reason = String((body && body.reason) || "").trim() || "Anúncio não atende às diretrizes.";
    const { error } = await sb.from("workshops").update({
      admin_approved: false,
      admin_approved_at: null,
      admin_rejection_reason: reason,
    }).eq("id", id);
    if (error) return j({ error: error.message }, 400);
    try {
      const { data: ws } = await sb.from("workshops")
        .select("name, slug, owner_user_id").eq("id", id).maybeSingle();
      if (ws?.owner_user_id) {
        const { data: owner } = await sb.from("users")
          .select("email, name").eq("id", ws.owner_user_id).maybeSingle();
        if (owner?.email) {
          const { sendWorkshopApprovalEmail } = await import("@/lib/branded-notifications.server");
          await sendWorkshopApprovalEmail({
            to: owner.email, ownerName: owner.name,
            workshopName: ws.name ?? "sua oficina", workshopSlug: ws.slug,
            approved: false, reason,
          });
        }
      }
    } catch (e) { console.error("[admin reject] email failed:", e); }
    return j({ ok: true });
  }

  m = path.match(/^workshops\/(\d+)$/);
  if (m && method === "DELETE") {
    const id = Number(m[1]);
    const { error } = await sb.from("workshops").delete().eq("id", id);
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true });
  }

  // ── Users ───────────────────────────────────────────────
  m = path.match(/^users\/(\d+)$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    const upd: any = {};
    if (body?.name !== undefined) upd.name = body.name;
    if (body?.email !== undefined) upd.email = body.email;
    if (body?.emailVerified !== undefined) upd.email_verified = !!body.emailVerified;
    if (Object.keys(upd).length) {
      const { error } = await sb.from("users").update(upd).eq("id", id);
      if (error) return j({ error: error.message }, 400);
    }
    return j({ ok: true });
  }
  if (m && method === "DELETE") {
    const id = Number(m[1]);
    const { error } = await sb.from("users").delete().eq("id", id);
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true });
  }

  // ── Garage admin: edit user / delete vehicle ────────────
  m = path.match(/^garage\/users\/(\d+)$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    const upd: any = {};
    if (body?.name !== undefined) upd.name = body.name;
    if (body?.email !== undefined) upd.email = body.email;
    const { error } = await sb.from("users").update(upd).eq("id", id);
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true });
  }
  m = path.match(/^garage\/vehicles\/(\d+)$/);
  if (m && method === "DELETE") {
    const id = Number(m[1]);
    const { error } = await sb.from("user_vehicles").delete().eq("id", id);
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true });
  }

  // ── Reports ─────────────────────────────────────────────
  m = path.match(/^reports\/(\d+)\/status$/);
  if (m && method === "PATCH") {
    const id = Number(m[1]);
    const { error } = await sb.from("vehicle_reports").update({ status: body?.status }).eq("id", id);
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true });
  }

  // Reenvia um relatório pago que ficou parado: aceita override de e-mail
  // para garantir entrega direta ao CLIENTE (nunca ao admin).
  m = path.match(/^reports\/(\d+)\/resend$/);
  if (m && method === "POST") {
    const id = Number(m[1]);
    const overrideEmail = String(body?.email || "").trim().toLowerCase();
    if (overrideEmail) {
      if (!overrideEmail.includes("@")) return j({ error: "E-mail inválido" }, 400);
      await sb.from("vehicle_reports").update({ email: overrideEmail, email_sent_at: null, status: "processing", error_message: null }).eq("id", id);
    } else {
      // permite reprocessar mesmo quando já houve envio anterior
      await sb.from("vehicle_reports").update({ email_sent_at: null, status: "processing", error_message: null }).eq("id", id);
    }
    const { processVehicleReport } = await import("@/lib/vehicle-report.server");
    const result = await processVehicleReport(id);
    return j(result, result.ok ? 200 : 500);
  }



  // ── Workshop images delete ──────────────────────────────
  m = path.match(/^workshops\/(\d+)\/images\/(\d+)$/);
  if (m && method === "DELETE") {
    const { error } = await sb.from("workshop_images").delete().eq("id", Number(m[2]));
    if (error) return j({ error: error.message }, 400);
    return j({ ok: true });
  }

  // ── Notifications send ──────────────────────────────────
  m = path.match(/^notifications\/(\d+)\/send$/);
  if (m && method === "POST") {
    const id = Number(m[1]);
    await sb.from("notifications").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", id);
    return j({ ok: true });
  }

  return j({ error: "not implemented", method, path }, 404);
}


export const Route = createFileRoute("/api/admin/$")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const guard = await requireAdmin(request);
        if (!guard.ok) return guard.res;
        const url = new URL(request.url);
        try {
          return await handleGET((params as any)._splat || "", url, guard.sb);
        } catch (e: any) {
          return j({ error: e?.message || "internal" }, 500);
        }
      },
      PATCH: async ({ request, params }) => {
        const guard = await requireAdmin(request);
        if (!guard.ok) return guard.res;
        try {
          const path = (params as any)._splat || "";
          let body: any = {};
          try { body = await request.json(); } catch {}
          return await handleMutate("PATCH", path, body, guard.sb);
        } catch (e: any) {
          return j({ error: e?.message || "internal" }, 500);
        }
      },
      POST: async ({ request, params }) => {
        const guard = await requireAdmin(request);
        if (!guard.ok) return guard.res;
        try {
          const path = (params as any)._splat || "";
          let body: any = {};
          try { body = await request.json(); } catch {}
          return await handleMutate("POST", path, body, guard.sb);
        } catch (e: any) {
          return j({ error: e?.message || "internal" }, 500);
        }
      },
      DELETE: async ({ request, params }) => {
        const guard = await requireAdmin(request);
        if (!guard.ok) return guard.res;
        try {
          const path = (params as any)._splat || "";
          return await handleMutate("DELETE", path, {}, guard.sb);
        } catch (e: any) {
          return j({ error: e?.message || "internal" }, 500);
        }
      },
    },
  },
});
