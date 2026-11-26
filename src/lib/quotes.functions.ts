import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// ─── Types shared with client ────────────────────────────────────────────────
export type QuoteStatus =
  | "requested"
  | "in_preparation"
  | "draft"
  | "sent"
  | "viewed"
  | "approved"
  | "rejected"
  | "revision_requested"
  | "expired"
  | "cancelled";

export interface QuotePhoto {
  id: number;
  uploaded_by_role: "client" | "workshop";
  caption: string | null;
  mime_type: string | null;
  created_at: string;
  url: string;
}

export interface QuoteListRow {
  id: number;
  workshop_id: number;
  client_user_id: number;
  status: QuoteStatus;
  total: number;
  valid_until: string | null;
  created_at: string;
  updated_at: string;
  vehicle_snapshot: Record<string, string | number | null> | null;
  client_snapshot: Record<string, string | number | null> | null;
  workshop_snapshot: Record<string, string | number | null> | null;
}

export interface QuoteItem {
  id?: number;
  kind: "service" | "part";
  description: string;
  brand?: string | null;
  quantity: number;
  unit_price: number;
  total?: number;
  sort_order?: number;
}

export interface QuoteFull extends QuoteListRow {
  client_request: string | null;
  workshop_notes: string | null;
  payment_terms: string | null;
  estimated_duration: string | null;
  subtotal: number;
  discount: number;
  rejection_reason: string | null;
  appointment_id: number | null;
  sent_at: string | null;
  responded_at: string | null;
  received_at: string | null;
  in_preparation_at: string | null;
  viewed_at: string | null;
  items: QuoteItem[];
  photos: QuotePhoto[];
  history: Array<{
    id: number;
    from_status: string | null;
    to_status: string;
    comment: string | null;
    actor_role: string | null;
    created_at: string;
  }>;
  client_snapshot: Record<string, string | number | null> | null;
  workshop_snapshot: Record<string, string | number | null> | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
async function getActor(ctx: {
  supabase: Awaited<ReturnType<typeof import("@supabase/supabase-js").createClient>>;
  userId: string;
}) {
  const { data: u, error } = await ctx.supabase
    .from("users")
    .select("id, name, email, phone, workshop_id, email_verified")
    .eq("auth_user_id", ctx.userId)
    .maybeSingle();
  if (error || !u) throw new Error("Usuário não encontrado");
  return u as {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    workshop_id: number | null;
    email_verified: boolean;
  };
}

async function logHistory(
  admin: any,
  quoteId: number,
  fromStatus: string | null,
  toStatus: string,
  actorUserId: number,
  actorRole: string,
  comment?: string,
) {
  await admin.from("quote_history").insert({
    quote_id: quoteId,
    from_status: fromStatus,
    to_status: toStatus,
    actor_user_id: actorUserId,
    actor_role: actorRole,
    comment: comment ?? null,
  });
}

async function notifyEmail(to: string, subject: string, html: string) {
  try {
    const { sendMail } = await import("./email.server");
    await sendMail({ to, subject, html });
  } catch (e) {
    console.error("[quotes] email send failed:", e);
  }
}

async function notifyUserPush(
  admin: unknown,
  notification: {
    user_id: string;
    actor_id?: string | null;
    type: string;
    title: string;
    body?: string | null;
    link?: string | null;
  },
) {
  // Apenas insere em user_notifications: o trigger
  // trg_dispatch_user_notification_push cuida do envio do push nativo.
  const notificationTable = (
    admin as {
      from: (table: "user_notifications") => {
        insert: (value: Record<string, unknown>) => PromiseLike<{ error?: Error | null }>;
      };
    }
  ).from("user_notifications");
  const { error } = await notificationTable.insert(notification);
  if (error) console.error("[push] user notification insert failed:", error);
}


// Returns every user that should be notified for a given workshop:
// (1) the workshop owner (workshops.owner_user_id -> users.id),
// (2) any staff user linked via users.workshop_id, deduped by users.id.
async function getWorkshopRecipients(
  admin: any,
  workshopId: number,
): Promise<
  Array<{ id: number; email: string | null; auth_user_id: string | null; name: string | null }>
> {
  const map = new Map<
    number,
    { id: number; email: string | null; auth_user_id: string | null; name: string | null }
  >();
  const { data: ws } = await admin
    .from("workshops")
    .select("owner_user_id")
    .eq("id", workshopId)
    .maybeSingle();
  if (ws?.owner_user_id) {
    const { data: owner } = await admin
      .from("users")
      .select("id, email, auth_user_id, name")
      .eq("id", ws.owner_user_id)
      .maybeSingle();
    if (owner) map.set(owner.id, owner);
  }
  const { data: staff } = await admin
    .from("users")
    .select("id, email, auth_user_id, name")
    .eq("workshop_id", workshopId);
  for (const s of staff ?? []) map.set(s.id, s);
  return Array.from(map.values());
}

async function getActorWorkshopIds(admin: any, actor: { id: number; workshop_id: number | null }) {
  const ids = new Set<number>();
  if (actor.workshop_id) ids.add(actor.workshop_id);
  const { data: owned } = await admin.from("workshops").select("id").eq("owner_user_id", actor.id);
  for (const w of owned ?? []) ids.add(w.id);
  return Array.from(ids);
}

function quoteEmailHtml(opts: {
  heading: string;
  greeting: string;
  message: string;
  quoteId: number;
  total?: number;
  cta: string;
  ctaUrl: string;
}) {
  const totalRow =
    opts.total != null
      ? `<tr><td style="padding:8px 12px;color:#64748b;font-size:13px">Total</td><td style="padding:8px 12px;color:#0f172a;font-weight:700">R$ ${opts.total.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>`
      : "";
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a">
    <h1 style="color:#16a34a;margin:0 0 8px;font-size:22px">${opts.heading}</h1>
    <p style="color:#334155;margin:0 0 8px">${opts.greeting}</p>
    <p style="color:#334155;margin:0 0 16px">${opts.message}</p>
    <table style="width:100%;border-collapse:collapse;background:#f8fafc;border-radius:8px;overflow:hidden;margin:8px 0 16px">
      <tr><td style="padding:8px 12px;color:#64748b;font-size:13px">Orçamento</td><td style="padding:8px 12px;color:#0f172a;font-weight:600">#${opts.quoteId}</td></tr>
      ${totalRow}
    </table>
    <p style="margin:24px 0"><a href="${opts.ctaUrl}" style="background:#16a34a;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;display:inline-block;font-weight:600">${opts.cta}</a></p>
    <p style="color:#64748b;font-size:12px;margin-top:32px">VoltiCar — orçamentos e serviços para veículos elétricos e híbridos.</p>
  </div>`;
}

function siteUrl() {
  return process.env.SITE_URL || "https://hub.volticar.com.br";
}

// ─── 1. Request a quote (client) ─────────────────────────────────────────────
export const requestQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        workshop_id: z.number().int().positive(),
        vehicle_id: z.number().int().positive().optional(),
        client_request: z.string().trim().min(5, "Descreva o serviço").max(2000),
        client_phone: z.string().trim().min(10, "Informe seu WhatsApp").max(30).optional(),
        share_obd: z.boolean().optional(),
        share_manual: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    if (!actor.email_verified) {
      const err: any = new Error(
        "Confirme seu e-mail antes de pedir um orçamento. Reenviamos o link agora se precisar.",
      );
      err.code = "email_not_verified";
      throw err;
    }
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const clientPhone = data.client_phone?.trim() || actor.phone;
    if (!clientPhone)
      throw new Error(
        "Informe seu WhatsApp para a oficina entrar em contato se o orçamento for aprovado.",
      );
    if (data.client_phone?.trim() && data.client_phone.trim() !== actor.phone) {
      await admin.from("users").update({ phone: data.client_phone.trim() }).eq("id", actor.id);
      actor.phone = data.client_phone.trim();
    }

    const { data: workshop } = await admin
      .from("workshops")
      .select("id, name, slug, logo_url, phone, whatsapp, city, state")
      .eq("id", data.workshop_id)
      .maybeSingle();
    if (!workshop) throw new Error("Oficina não encontrada");

    let vehicleSnapshot: Record<string, unknown> | null = null;
    if (data.vehicle_id) {
      const { data: v } = await admin
        .from("user_vehicles")
        .select(
          "id, nickname, brand_text, model_text, license_plate, current_km, purchase_year, color, version_id",
        )
        .eq("id", data.vehicle_id)
        .eq("user_id", actor.id)
        .maybeSingle();
      if (v) {
        let versionInfo: {
          brand?: string;
          model?: string;
          year?: number;
          version?: string;
          battery_kwh?: number | null;
          motor_hp?: number | null;
          range_km?: number | null;
        } | null = null;
        if (v.version_id) {
          const { data: ver } = await admin
            .from("vehicle_versions")
            .select(
              "name, year, battery_kwh, motor_hp, range_km, vehicle_models(name, vehicle_brands(name))",
            )
            .eq("id", v.version_id)
            .maybeSingle();
          if (ver)
            versionInfo = {
              brand: (ver as any).vehicle_models?.vehicle_brands?.name,
              model: (ver as any).vehicle_models?.name,
              year: (ver as any).year,
              version: (ver as any).name,
              battery_kwh: (ver as any).battery_kwh,
              motor_hp: (ver as any).motor_hp,
              range_km: (ver as any).range_km,
            };
        }
        vehicleSnapshot = {
          nickname: v.nickname,
          brand: v.brand_text ?? versionInfo?.brand ?? null,
          model: v.model_text ?? versionInfo?.model ?? null,
          version: versionInfo?.version ?? null,
          year: v.purchase_year ?? versionInfo?.year ?? null,
          plate: v.license_plate,
          km: v.current_km,
          color: v.color,
          battery_kwh: versionInfo?.battery_kwh ?? null,
          motor_hp: versionInfo?.motor_hp ?? null,
          range_km: versionInfo?.range_km ?? null,
        };
      }
    }

    // Anexa snapshot OBD (formato compatível com ObdReportPayload.obd_data)
    let obdSnapshot: Record<string, unknown> | null = null;
    let manualReport: Record<string, unknown> | null = null;
    if (data.vehicle_id && data.share_manual !== false) {
      // Últimos serviços manuais + contagem de despesas (sempre, para a oficina ver o histórico)
      const { data: services } = await admin
        .from("service_records")
        .select("title, serviced_at, km_at_service, workshop_name, cost")
        .eq("user_vehicle_id", data.vehicle_id)
        .order("serviced_at", { ascending: false })
        .limit(10);
      const { count: expensesCount } = await admin
        .from("vehicle_expenses")
        .select("*", { count: "exact", head: true })
        .eq("user_vehicle_id", data.vehicle_id);
      manualReport = {
        captured_at: new Date().toISOString(),
        purchase_year: vehicleSnapshot?.year ?? null,
        service_records: (services ?? []).map((s) => ({
          title: s.title ?? "Serviço",
          date: s.serviced_at ?? null,
          km: s.km_at_service ?? null,
          workshop: s.workshop_name ?? null,
          cost: s.cost ?? null,
        })),
        expenses_count: expensesCount ?? 0,
      };
    }
    if (data.share_obd && data.vehicle_id) {
      const { data: lastSession } = await admin
        .from("obd_sessions")
        .select("id, started_at, dtcs, summary, vin, protocol")
        .eq("user_vehicle_id", data.vehicle_id)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { data: recentSessions } = await admin
        .from("obd_sessions")
        .select("started_at, dtcs")
        .eq("user_vehicle_id", data.vehicle_id)
        .order("started_at", { ascending: false })
        .limit(5);
      const allDtcs = Array.from(new Set((recentSessions ?? []).flatMap((s) => (s.dtcs as string[]) ?? [])));

      // health score (best-effort)
      let healthScore: number | null = null;
      try {
        const { data: scoreRow } = await admin
          .from("obd_insights_daily")
          .select("insights")
          .eq("user_vehicle_id", data.vehicle_id)
          .order("date", { ascending: false })
          .limit(1)
          .maybeSingle();
        const ins = (scoreRow?.insights ?? null) as { score?: number; health_score?: number } | null;
        healthScore = ins?.score ?? ins?.health_score ?? null;
      } catch { /* ignore */ }

      // readings da última sessão (summary é Record<pid, {value, unit, label}>)
      const summary = (lastSession?.summary ?? {}) as Record<string, { value?: number; unit?: string; label?: string }>;
      const readings: Record<string, { value?: number; unit?: string; label?: string }> = {};
      for (const [k, v] of Object.entries(summary)) {
        if (k === "tag" || !v || typeof v !== "object") continue;
        readings[k] = { value: v.value, unit: v.unit, label: v.label };
      }

      obdSnapshot = {
        shared_at: new Date().toISOString(),
        capturedAt: lastSession?.started_at ?? null,
        last_session_at: lastSession?.started_at ?? null,
        vin: lastSession?.vin ?? null,
        protocol: lastSession?.protocol ?? null,
        km: vehicleSnapshot?.km ?? null,
        healthScore,
        dtcs: (lastSession?.dtcs as string[]) ?? [],
        recent_dtcs: allDtcs,
        readings,
      };
    }

    const { data: q, error: insErr } = await admin
      .from("quotes")
      .insert({
        workshop_id: data.workshop_id,
        client_user_id: actor.id,
        vehicle_id: data.vehicle_id ?? null,
        vehicle_snapshot: vehicleSnapshot as any,
        client_snapshot: { name: actor.name, email: actor.email, phone: clientPhone } as any,
        workshop_snapshot: {
          name: workshop.name,
          slug: workshop.slug,
          logo_url: workshop.logo_url,
          phone: workshop.phone,
          whatsapp: workshop.whatsapp,
          city: workshop.city,
          state: workshop.state,
        } as any,
        status: "requested",
        client_request: data.client_request,
        obd_snapshot_json: obdSnapshot as any,
        client_manual_report_json: manualReport as any,
      })
      .select("id")
      .single();
    if (insErr || !q) throw insErr ?? new Error("Falha ao criar orçamento");

    await logHistory(
      admin,
      q.id,
      null,
      "requested",
      actor.id,
      "client",
      "Solicitação aberta pelo cliente",
    );

    // notify workshop owner + any staff linked to the workshop — email + in-app
    const recipients = await getWorkshopRecipients(admin, data.workshop_id);
    if (recipients.length) {
      const ctaUrl = `${siteUrl()}/meu-painel/orcamentos?recebidos=1&orcamento=${q.id}`;
      const html = quoteEmailHtml({
        heading: "Nova solicitação de orçamento",
        greeting: `Olá, ${workshop.name}!`,
        message: `${actor.name} pediu um orçamento. Acesse o painel da oficina para preparar a proposta.`,
        quoteId: q.id,
        cta: "Abrir no painel",
        ctaUrl,
      });
      for (const s of recipients) {
        if (s.email) void notifyEmail(s.email, `Nova solicitação de orçamento #${q.id}`, html);
        if (s.auth_user_id) {
          await notifyUserPush(admin, {
            user_id: s.auth_user_id,
            actor_id: null,
            type: "quote_requested",
            title: "Nova solicitação de orçamento",
            body: `${actor.name} pediu um orçamento`,
            link: `/meu-painel/orcamentos?recebidos=1&orcamento=${q.id}`,
          });
        }
      }
    }

    return { id: q.id };
  });

// ─── 2. List quotes (auto-detects client vs workshop staff) ──────────────────
export const listQuotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ scope: z.enum(["client", "workshop"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    let query = admin
      .from("quotes")
      .select(
        "id, workshop_id, client_user_id, status, total, valid_until, created_at, updated_at, vehicle_snapshot, client_snapshot, workshop_snapshot",
      )
      .order("updated_at", { ascending: false })
      .limit(200);
    if (data.scope === "client") query = query.eq("client_user_id", actor.id);
    else {
      const workshopIds = await getActorWorkshopIds(admin, actor);
      if (!workshopIds.length) return { items: [] as QuoteListRow[] };
      query = query.in("workshop_id", workshopIds);
    }
    const { data: rows, error } = await query;
    if (error) throw error;
    return { items: (rows ?? []) as unknown as QuoteListRow[] };
  });

// ─── 3. Get full quote with items + history ──────────────────────────────────
export const getQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.number().int().positive() }).parse(d))
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { data: q, error } = await admin
      .from("quotes")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !q) throw new Error("Orçamento não encontrado");
    // access check
    const isClient = q.client_user_id === actor.id;
    const workshopIds = await getActorWorkshopIds(admin, actor);
    const isStaff = workshopIds.includes(q.workshop_id);
    if (!isClient && !isStaff) throw new Error("Sem permissão para ver este orçamento");

    // Mark received by workshop on first open
    if (isStaff && !q.received_at) {
      const now = new Date().toISOString();
      await admin.from("quotes").update({ received_at: now }).eq("id", q.id);
      await logHistory(
        admin,
        q.id,
        q.status,
        q.status,
        actor.id,
        "workshop",
        "Oficina visualizou a solicitação",
      );
      q.received_at = now;
      // notify client (in-app only) that the workshop received it
      const { data: clientUser } = await admin
        .from("users")
        .select("auth_user_id")
        .eq("id", q.client_user_id)
        .maybeSingle();
      if (clientUser?.auth_user_id) {
        await notifyUserPush(admin, {
          user_id: clientUser.auth_user_id,
          actor_id: null,
          type: "quote_received",
          title: "Sua solicitação foi recebida",
          body: `${(q.workshop_snapshot as any)?.name ?? "A oficina"} já abriu seu pedido de orçamento.`,
          link: `/meu-painel/orcamentos?orcamento=${q.id}`,
        });
      }
    }

    // Mark viewed by client on first open
    if (isClient && q.status === "sent" && !q.viewed_at) {
      const now = new Date().toISOString();
      await admin.from("quotes").update({ status: "viewed", viewed_at: now }).eq("id", q.id);
      await logHistory(
        admin,
        q.id,
        "sent",
        "viewed",
        actor.id,
        "client",
        "Cliente visualizou o orçamento",
      );
      q.status = "viewed";
      q.viewed_at = now;
      // notify workshop owner + staff
      const recipients = await getWorkshopRecipients(admin, q.workshop_id);
      for (const s of recipients) {
        if (s.auth_user_id)
          await notifyUserPush(admin, {
            user_id: s.auth_user_id,
            actor_id: null,
            type: "quote_viewed",
            title: "Cliente visualizou o orçamento",
            body: `${actor.name} abriu o orçamento #${q.id}.`,
            link: `/meu-painel/orcamentos?recebidos=1&orcamento=${q.id}`,
          });
      }
    }

    // expire check (on read)
    if (
      q.valid_until &&
      (q.status === "sent" || q.status === "viewed") &&
      new Date(q.valid_until) < new Date()
    ) {
      await admin.from("quotes").update({ status: "expired" }).eq("id", q.id);
      await logHistory(
        admin,
        q.id,
        q.status,
        "expired",
        actor.id,
        isStaff ? "workshop" : "client",
        "Validade expirada",
      );
      q.status = "expired";
    }

    const [{ data: items }, { data: history }, { data: photoRows }, { data: clientUser }] =
      await Promise.all([
        admin
          .from("quote_items")
          .select("id, kind, description, brand, quantity, unit_price, total, sort_order")
          .eq("quote_id", q.id)
          .order("sort_order")
          .order("id"),
        admin
          .from("quote_history")
          .select("id, from_status, to_status, comment, actor_role, created_at")
          .eq("quote_id", q.id)
          .order("created_at"),
        admin
          .from("quote_photos")
          .select("id, uploaded_by_role, caption, mime_type, storage_path, created_at")
          .eq("quote_id", q.id)
          .order("created_at"),
        isStaff
          ? admin
              .from("users")
              .select("name, email, phone")
              .eq("id", q.client_user_id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

    const photos: QuotePhoto[] = [];
    for (const p of photoRows ?? []) {
      const { data: signed } = await admin.storage
        .from("quote-photos")
        .createSignedUrl(p.storage_path, 60 * 60);
      photos.push({
        id: p.id,
        uploaded_by_role: p.uploaded_by_role as any,
        caption: p.caption,
        mime_type: p.mime_type,
        created_at: p.created_at,
        url: signed?.signedUrl ?? "",
      });
    }

    const clientSnapshot = clientUser
      ? {
          ...((q.client_snapshot as Record<string, unknown> | null) ?? {}),
          name: clientUser.name,
          email: clientUser.email,
          phone: clientUser.phone,
        }
      : q.client_snapshot;

    return {
      quote: {
        ...q,
        client_snapshot: clientSnapshot,
        items: items ?? [],
        history: history ?? [],
        photos,
      } as unknown as QuoteFull,
      role: isStaff ? "workshop" : "client",
    };
  });

// ─── 4. Save quote draft (workshop staff) ────────────────────────────────────
export const saveQuoteDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.number().int().positive(),
        workshop_notes: z.string().max(4000).optional().nullable(),
        payment_terms: z.string().max(500).optional().nullable(),
        estimated_duration: z.string().max(120).optional().nullable(),
        discount: z.number().min(0).max(1_000_000).optional(),
        valid_until: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .nullable(),
        items: z
          .array(
            z.object({
              kind: z.enum(["service", "part"]),
              description: z.string().trim().min(1).max(500),
              brand: z.string().max(120).optional().nullable(),
              quantity: z.number().positive().max(10_000),
              unit_price: z.number().min(0).max(1_000_000),
            }),
          )
          .max(100),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const workshopIds = await getActorWorkshopIds(admin, actor);
    if (!workshopIds.length) throw new Error("Sem oficina vinculada");

    const { data: q } = await admin
      .from("quotes")
      .select("id, workshop_id, status")
      .eq("id", data.id)
      .maybeSingle();
    if (!q) throw new Error("Orçamento não encontrado");
    if (!workshopIds.includes(q.workshop_id)) throw new Error("Sem permissão");
    if (!["requested", "in_preparation", "draft", "revision_requested"].includes(q.status))
      throw new Error(`Não é possível editar (status: ${q.status})`);

    const prevStatus = q.status;
    await admin
      .from("quotes")
      .update({
        workshop_notes: data.workshop_notes ?? null,
        payment_terms: data.payment_terms ?? null,
        estimated_duration: data.estimated_duration ?? null,
        discount: data.discount ?? 0,
        valid_until: data.valid_until ?? null,
        status: "draft",
      })
      .eq("id", data.id);

    // replace items
    await admin.from("quote_items").delete().eq("quote_id", data.id);
    if (data.items.length) {
      await admin.from("quote_items").insert(
        data.items.map((it, idx) => ({
          quote_id: data.id,
          kind: it.kind,
          description: it.description,
          brand: it.brand ?? null,
          quantity: it.quantity,
          unit_price: it.unit_price,
          sort_order: idx,
        })),
      );
    }

    if (prevStatus !== "draft") {
      await logHistory(
        admin,
        data.id,
        prevStatus,
        "draft",
        actor.id,
        "workshop",
        "Orçamento em preparação",
      );
    }
    return { ok: true };
  });

// ─── 5. Send quote to client ─────────────────────────────────────────────────
export const sendQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.number().int().positive() }).parse(d))
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const workshopIds = await getActorWorkshopIds(admin, actor);
    if (!workshopIds.length) throw new Error("Sem oficina vinculada");

    const { data: q } = await admin
      .from("quotes")
      .select("id, workshop_id, status, total, client_user_id, workshop_snapshot, valid_until")
      .eq("id", data.id)
      .maybeSingle();
    if (!q) throw new Error("Orçamento não encontrado");
    if (!workshopIds.includes(q.workshop_id)) throw new Error("Sem permissão");
    if (!["draft", "in_preparation", "requested", "revision_requested"].includes(q.status))
      throw new Error("Não é possível enviar nesse status");

    const { count } = await admin
      .from("quote_items")
      .select("*", { count: "exact", head: true })
      .eq("quote_id", data.id);
    if (!count) throw new Error("Adicione ao menos um item antes de enviar");

    const validUntil =
      q.valid_until || new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 10);
    await admin
      .from("quotes")
      .update({ status: "sent", sent_at: new Date().toISOString(), valid_until: validUntil })
      .eq("id", data.id);
    await logHistory(
      admin,
      data.id,
      q.status,
      "sent",
      actor.id,
      "workshop",
      "Orçamento enviado ao cliente",
    );

    // notify client
    const { data: client } = await admin
      .from("users")
      .select("email, auth_user_id, name")
      .eq("id", q.client_user_id)
      .maybeSingle();
    const wsName = (q.workshop_snapshot as any)?.name ?? "Oficina";
    if (client?.email) {
      const html = quoteEmailHtml({
        heading: "Você recebeu um orçamento",
        greeting: `Olá, ${client.name}!`,
        message: `${wsName} enviou o orçamento solicitado. Confira os itens, valores e responda quando estiver pronto.`,
        quoteId: data.id,
        total: Number(q.total),
        cta: "Ver orçamento",
        ctaUrl: `${siteUrl()}/meu-painel/orcamentos?orcamento=${data.id}`,
      });
      void notifyEmail(client.email, `VoltiCar — Orçamento #${data.id} recebido`, html);
    }
    if (client?.auth_user_id) {
      await notifyUserPush(admin, {
        user_id: client.auth_user_id,
        actor_id: null,
        type: "quote_sent",
        title: "Você recebeu um orçamento",
        body: `${wsName} enviou seu orçamento`,
        link: `/meu-painel/orcamentos?orcamento=${data.id}`,
      });
    }
    return { ok: true };
  });

// ─── 6. Respond (approve / reject / revision) ────────────────────────────────
export const respondQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.number().int().positive(),
        action: z.enum(["approve", "reject", "request_revision"]),
        comment: z.string().max(2000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { data: q } = await admin.from("quotes").select("*").eq("id", data.id).maybeSingle();
    if (!q) throw new Error("Orçamento não encontrado");
    if (q.client_user_id !== actor.id) throw new Error("Sem permissão");
    if (!["sent", "viewed"].includes(q.status))
      throw new Error("Não é possível responder nesse status");

    const newStatus: QuoteStatus =
      data.action === "approve"
        ? "approved"
        : data.action === "reject"
          ? "rejected"
          : "revision_requested";
    let appointmentId: number | null = null;

    if (data.action === "approve") {
      // create pending appointment
      const desc = `Orçamento #${q.id} aprovado pelo cliente`;
      const { data: appt } = await admin
        .from("workshop_appointments")
        .insert({
          workshop_id: q.workshop_id,
          client_name: actor.name,
          client_phone: actor.phone ?? "",
          vehicle_info: q.vehicle_snapshot
            ? `${(q.vehicle_snapshot as any).brand ?? ""} ${(q.vehicle_snapshot as any).model ?? ""} ${(q.vehicle_snapshot as any).year ?? ""}`.trim()
            : null,
          service_type: q.estimated_duration ? `Aprovado · ${q.estimated_duration}` : "Aprovado",
          scheduled_at: null,
          status: "pending_schedule",
          notes: desc,
          quote_id: q.id,
        })
        .select("id")
        .single();
      appointmentId = appt?.id ?? null;
    }

    await admin
      .from("quotes")
      .update({
        status: newStatus,
        responded_at: new Date().toISOString(),
        rejection_reason: data.action === "reject" ? (data.comment ?? null) : null,
        appointment_id: appointmentId,
      })
      .eq("id", data.id);

    await logHistory(
      admin,
      data.id,
      q.status,
      newStatus,
      actor.id,
      "client",
      data.comment ?? undefined,
    );

    // notify workshop owner + staff
    const recipients = await getWorkshopRecipients(admin, q.workshop_id);
    const wsName = (q.workshop_snapshot as any)?.name ?? "Oficina";
    const title =
      data.action === "approve"
        ? "Orçamento aprovado"
        : data.action === "reject"
          ? "Orçamento recusado"
          : "Cliente pediu revisão";
    const msg =
      data.action === "approve"
        ? `${actor.name} aprovou o orçamento #${data.id}. Um agendamento foi criado — confirme data e hora.`
        : data.action === "reject"
          ? `${actor.name} recusou o orçamento #${data.id}.${data.comment ? ` Motivo: ${data.comment}` : ""}`
          : `${actor.name} pediu revisão do orçamento #${data.id}.${data.comment ? ` Comentário: ${data.comment}` : ""}`;
    if (recipients.length) {
      const html = quoteEmailHtml({
        heading: title,
        greeting: `Olá, ${wsName}!`,
        message: msg,
        quoteId: data.id,
        total: Number(q.total),
        cta: "Abrir no painel",
        ctaUrl: `${siteUrl()}/meu-painel/orcamentos?recebidos=1&orcamento=${data.id}`,
      });
      for (const s of recipients) {
        if (s.email) void notifyEmail(s.email, `VoltiCar — ${title} #${data.id}`, html);
        if (s.auth_user_id) {
          await notifyUserPush(admin, {
            user_id: s.auth_user_id,
            actor_id: null,
            type: `quote_${data.action}`,
            title,
            body: msg.slice(0, 200),
            link: `/meu-painel/orcamentos?recebidos=1&orcamento=${data.id}`,
          });
        }
      }
    }
    return { ok: true, appointment_id: appointmentId };
  });

// ─── 7. Mark "in preparation" (workshop ack) ─────────────────────────────────
export const markInPreparation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.number().int().positive() }).parse(d))
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const workshopIds = await getActorWorkshopIds(admin, actor);
    if (!workshopIds.length) throw new Error("Sem oficina vinculada");
    const { data: q } = await admin
      .from("quotes")
      .select("id, workshop_id, status, client_user_id, workshop_snapshot")
      .eq("id", data.id)
      .maybeSingle();
    if (!q) throw new Error("Orçamento não encontrado");
    if (!workshopIds.includes(q.workshop_id)) throw new Error("Sem permissão");
    if (!["requested", "revision_requested"].includes(q.status))
      throw new Error("Não é possível marcar nesse status");

    const now = new Date().toISOString();
    await admin
      .from("quotes")
      .update({ status: "in_preparation", in_preparation_at: now, received_at: now })
      .eq("id", data.id);
    await logHistory(
      admin,
      data.id,
      q.status,
      "in_preparation",
      actor.id,
      "workshop",
      "Oficina iniciou a preparação",
    );

    // Notify client
    const { data: client } = await admin
      .from("users")
      .select("email, auth_user_id, name")
      .eq("id", q.client_user_id)
      .maybeSingle();
    const wsName = (q.workshop_snapshot as any)?.name ?? "Oficina";
    if (client?.email) {
      const html = quoteEmailHtml({
        heading: "Sua oficina está preparando o orçamento",
        greeting: `Olá, ${client.name}!`,
        message: `${wsName} recebeu seu pedido e já está montando a proposta. Em breve você receberá o orçamento detalhado.`,
        quoteId: data.id,
        cta: "Acompanhar pedido",
        ctaUrl: `${siteUrl()}/meu-painel/orcamentos?orcamento=${data.id}`,
      });
      void notifyEmail(client.email, `VoltiCar — Orçamento #${data.id} em preparação`, html);
    }
    if (client?.auth_user_id) {
      await notifyUserPush(admin, {
        user_id: client.auth_user_id,
        actor_id: null,
        type: "quote_in_preparation",
        title: "Orçamento em preparação",
        body: `${wsName} está montando sua proposta.`,
        link: `/meu-painel/orcamentos?orcamento=${data.id}`,
      });
    }
    return { ok: true };
  });

// ─── 8. Update client request (client edits own request) ─────────────────────
export const updateClientRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.number().int().positive(),
        client_request: z.string().trim().min(5).max(2000),
        vehicle_id: z.number().int().positive().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { data: q } = await admin
      .from("quotes")
      .select("id, client_user_id, status")
      .eq("id", data.id)
      .maybeSingle();
    if (!q) throw new Error("Orçamento não encontrado");
    if (q.client_user_id !== actor.id) throw new Error("Sem permissão");
    if (!["requested", "in_preparation", "draft", "revision_requested"].includes(q.status)) {
      throw new Error("Não é possível editar após envio");
    }

    const patch: Record<string, unknown> = { client_request: data.client_request };
    if (data.vehicle_id) {
      const { data: v } = await admin
        .from("user_vehicles")
        .select("id, brand_text, model_text, license_plate, current_km, purchase_year, color")
        .eq("id", data.vehicle_id)
        .eq("user_id", actor.id)
        .maybeSingle();
      if (v) {
        patch.vehicle_id = v.id;
        patch.vehicle_snapshot = {
          brand: v.brand_text,
          model: v.model_text,
          year: v.purchase_year,
          plate: v.license_plate,
          km: v.current_km,
          color: v.color,
        };
      }
    }
    await admin
      .from("quotes")
      .update(patch as any)
      .eq("id", data.id);
    await logHistory(
      admin,
      data.id,
      q.status,
      q.status,
      actor.id,
      "client",
      "Cliente atualizou a solicitação",
    );
    return { ok: true };
  });

// ─── 9. Cancel quote (client) ────────────────────────────────────────────────
export const cancelQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.number().int().positive(), reason: z.string().max(500).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { data: q } = await admin
      .from("quotes")
      .select("id, client_user_id, status, workshop_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!q) throw new Error("Orçamento não encontrado");
    if (q.client_user_id !== actor.id) throw new Error("Sem permissão");
    if (["approved", "rejected", "cancelled", "expired"].includes(q.status))
      throw new Error("Já encerrado");
    await admin.from("quotes").update({ status: "cancelled" }).eq("id", data.id);
    await logHistory(
      admin,
      data.id,
      q.status,
      "cancelled",
      actor.id,
      "client",
      data.reason ?? "Cancelado pelo cliente",
    );
    // notify workshop owner + staff
    const recipients = await getWorkshopRecipients(admin, q.workshop_id);
    for (const s of recipients) {
      if (s.auth_user_id)
        await notifyUserPush(admin, {
          user_id: s.auth_user_id,
          actor_id: null,
          type: "quote_cancelled",
          title: "Cliente cancelou o orçamento",
          body: data.reason ?? null,
          link: `/meu-painel/orcamentos?recebidos=1&orcamento=${data.id}`,
        });
    }
    return { ok: true };
  });

// ─── 10. Add photo to quote ──────────────────────────────────────────────────
export const addQuotePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.number().int().positive(),
        filename: z.string().min(1).max(120),
        mime_type: z.string().regex(/^image\//, "Apenas imagens"),
        data_base64: z.string().min(10),
        caption: z.string().max(280).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { data: q } = await admin
      .from("quotes")
      .select("id, client_user_id, workshop_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!q) throw new Error("Orçamento não encontrado");
    const isClient = q.client_user_id === actor.id;
    const workshopIds = await getActorWorkshopIds(admin, actor);
    const isStaff = workshopIds.includes(q.workshop_id);
    if (!isClient && !isStaff) throw new Error("Sem permissão");

    const buf = Buffer.from(data.data_base64, "base64");
    if (buf.byteLength > 5 * 1024 * 1024) throw new Error("Foto acima de 5MB");
    const ext =
      (data.filename.split(".").pop() || "jpg")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 5) || "jpg";
    const path = `quotes/${q.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: upErr } = await admin.storage
      .from("quote-photos")
      .upload(path, buf, { contentType: data.mime_type, upsert: false });
    if (upErr) throw upErr;

    const { data: row, error: insErr } = await admin
      .from("quote_photos")
      .insert({
        quote_id: q.id,
        uploaded_by_user_id: actor.id,
        uploaded_by_role: isStaff ? "workshop" : "client",
        storage_path: path,
        mime_type: data.mime_type,
        size_bytes: buf.byteLength,
        caption: data.caption ?? null,
      })
      .select("id")
      .single();
    if (insErr) throw insErr;
    return { id: row.id };
  });

// ─── 11. Delete photo ────────────────────────────────────────────────────────
export const deleteQuotePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ photo_id: z.number().int().positive() }).parse(d))
  .handler(async ({ data, context }) => {
    const actor = await getActor(context as any);
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { data: p } = await admin
      .from("quote_photos")
      .select("id, storage_path, uploaded_by_user_id, quote_id")
      .eq("id", data.photo_id)
      .maybeSingle();
    if (!p) return { ok: true };
    if (p.uploaded_by_user_id !== actor.id) {
      // allow workshop staff/admin owners to remove their own photos only
      throw new Error("Apenas quem enviou pode remover");
    }
    await admin.storage.from("quote-photos").remove([p.storage_path]);
    await admin.from("quote_photos").delete().eq("id", p.id);
    return { ok: true };
  });

// ─── 12. Resend email verification ───────────────────────────────────────────
export const resendEmailVerification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const actor = await getActor(context as any);
    if (actor.email_verified) return { ok: true, already: true };
    const admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: actor.email,
    });
    if (error) throw error;
    return { ok: true };
  });
