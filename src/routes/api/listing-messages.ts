import { createFileRoute } from "@tanstack/react-router";

type ListingMessageRow = {
  id: number;
  listing_id: number;
  listing_title: string | null;
  listing_image: string | null;
  sender_id: number;
  vendor_wp_id: number | null;
  vendor_name: string | null;
  content: string;
  reply: string | null;
  replied_at: string | null;
  read_at: string | null;
  created_at: string | null;
  obd_report_json?: unknown;
  conversation_id?: string | null;
  buyer_id?: number | null;
  recipient_id?: number | null;
};

function sameEmail(a?: string | null, b?: string | null) {
  return !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
}

async function resolveVendorAccess(supabaseAdmin: any, email: string | null) {
  const vendorWpIds = new Set<number>();
  const listingIds = new Set<number>();
  if (!email) return { vendorWpIds, listingIds };

  const normalizedEmail = email.trim().toLowerCase();

  const [{ data: maps }, { data: listings }] = await Promise.all([
    supabaseAdmin
      .from("seller_email_map")
      .select("wp_user_id, email, active")
      .eq("active", true),
    supabaseAdmin
      .from("external_listings")
      .select("wp_id, owner_wp_user_id, owner_email")
      .limit(5000),
  ]);

  for (const m of maps ?? []) {
    if (sameEmail(m.email, normalizedEmail) && m.wp_user_id) vendorWpIds.add(Number(m.wp_user_id));
  }
  for (const l of listings ?? []) {
    if (!sameEmail(l.owner_email, normalizedEmail)) continue;
    if (l.owner_wp_user_id) vendorWpIds.add(Number(l.owner_wp_user_id));
    if (l.wp_id) listingIds.add(Number(l.wp_id));
  }

  return { vendorWpIds, listingIds };
}

async function findVendorEmail(supabaseAdmin: any, listingId?: number | string, vendorWpId?: number | string | null) {
  const listingNumber = listingId ? Number(listingId) : null;
  const vendorNumber = vendorWpId ? Number(vendorWpId) : null;

  if (listingNumber) {
    const { data: listing } = await supabaseAdmin
      .from("external_listings")
      .select("owner_email")
      .eq("wp_id", listingNumber)
      .maybeSingle();
    if (listing?.owner_email) return listing.owner_email as string;
  }

  if (vendorNumber) {
    const { data: map } = await supabaseAdmin
      .from("seller_email_map")
      .select("email,active")
      .eq("wp_user_id", vendorNumber)
      .eq("active", true)
      .maybeSingle();
    if (map?.email) return map.email as string;

    const { data: listing } = await supabaseAdmin
      .from("external_listings")
      .select("owner_email")
      .eq("owner_wp_user_id", vendorNumber)
      .not("owner_email", "is", null)
      .limit(1)
      .maybeSingle();
    if (listing?.owner_email) return listing.owner_email as string;
  }

  return null;
}

export const Route = createFileRoute("/api/listing-messages")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAppUserId, getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const appUserId = await getAppUserId(request);
        const authUser = await getAuthUserFromRequest(request);
        if (!appUserId) return Response.json([], { status: 401 });
        const url = new URL(request.url);
        const listingId = url.searchParams.get("listingId");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // ── (1) Descobre as CONVERSAS das quais eu participo ─────────────
        // Participação = fui remetente, sou o comprador da conversa, sou o
        // destinatário, ou sou o vendedor do anúncio. Nada é liberado por
        // conhecer um conversation_id.
        const conversationIds = new Set<string>();

        const { data: mine } = await supabaseAdmin
          .from("listing_messages")
          .select("conversation_id")
          .or(`sender_id.eq.${appUserId},buyer_id.eq.${appUserId},recipient_id.eq.${appUserId}`)
          .limit(2000);
        for (const r of (mine ?? []) as Array<{ conversation_id: string | null }>) {
          if (r.conversation_id) conversationIds.add(r.conversation_id);
        }

        const myEmail = authUser?.email ?? null;
        if (myEmail) {
          const { vendorWpIds, listingIds } = await resolveVendorAccess(supabaseAdmin, myEmail);
          const wpIds = Array.from(vendorWpIds);
          const ownedListingIds = Array.from(listingIds);
          const collect = async (column: "vendor_wp_id" | "listing_id", values: number[]) => {
            if (values.length === 0) return;
            const { data } = await supabaseAdmin
              .from("listing_messages")
              .select("conversation_id")
              .in(column, values)
              .limit(2000);
            for (const r of (data ?? []) as Array<{ conversation_id: string | null }>) {
              if (r.conversation_id) conversationIds.add(r.conversation_id);
            }
          };
          await collect("vendor_wp_id", wpIds);
          await collect("listing_id", ownedListingIds);
        }

        if (conversationIds.size === 0) return Response.json([]);

        // ── (2) Carrega apenas as mensagens dessas conversas ──────────────
        let msgQ = supabaseAdmin
          .from("listing_messages")
          .select("*")
          .in("conversation_id", Array.from(conversationIds))
          .order("created_at", { ascending: true })
          .limit(1000);
        if (listingId) msgQ = msgQ.eq("listing_id", Number(listingId));
        const { data: rows } = await msgQ;
        const messages = (rows ?? []) as ListingMessageRow[];

        // ── (3) Marca como lidas as que são para mim ──────────────────────
        const unread = messages
          .filter((m) => !m.read_at && m.sender_id !== appUserId)
          .map((m) => m.id);
        if (unread.length) {
          await supabaseAdmin
            .from("listing_messages")
            .update({ read_at: new Date().toISOString() })
            .in("id", unread);
        }

        const all = messages.map((m) => ({
          ...m,
          direction: m.sender_id === appUserId ? ("sent" as const) : ("received" as const),
          mine: m.sender_id === appUserId,
        }));
        return Response.json(all);
      },
      POST: async ({ request }) => {
        const { getAppUserId, getAuthUserFromRequest } = await import("@/lib/api-auth.server");
        const authUser = await getAuthUserFromRequest(request);
        const appUserId = await getAppUserId(request);
        if (!appUserId) return Response.json({ error: "Não autenticado" }, { status: 401 });
        const body = (await request.json().catch(() => ({}))) as {
          listingId?: number | string;
          conversationId?: string | null;
          listingTitle?: string;
          listingImage?: string;
          vendorWpId?: number | string;
          vendorName?: string;
          content?: string;
          obdReportJson?: unknown;
          // Vendedor respondendo a uma mensagem existente
          replyToId?: number | string;
          replyText?: string;
        };

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // ── (A) Vendor reply ────────────────────────────────────────────
        if (body.replyToId && body.replyText) {
          const replyText = String(body.replyText).slice(0, 4000);
          const { data: original, error: e0 } = await supabaseAdmin
            .from("listing_messages")
            .select("id, listing_id, listing_title, sender_id, vendor_wp_id, vendor_name")
            .eq("id", Number(body.replyToId))
            .maybeSingle();
          if (e0 || !original) return Response.json({ error: "Mensagem não encontrada" }, { status: 404 });
          // Verifica que o usuário é o vendedor mapeado
          const myEmail = authUser?.email ?? null;
          if (!myEmail) return Response.json({ error: "Sem email" }, { status: 403 });
          const { vendorWpIds, listingIds } = await resolveVendorAccess(supabaseAdmin, myEmail);
          const canReply =
            (original.vendor_wp_id != null && vendorWpIds.has(Number(original.vendor_wp_id))) ||
            listingIds.has(Number(original.listing_id));
          if (!canReply) {
            return Response.json({ error: "Sem permissão" }, { status: 403 });
          }
          const { data: updated, error: e1 } = await supabaseAdmin
            .from("listing_messages")
            .update({ reply: replyText, replied_at: new Date().toISOString() })
            .eq("id", original.id)
            .select("*")
            .maybeSingle();
          if (e1) return Response.json({ error: e1.message }, { status: 500 });

          // Notifica o comprador (sininho + push nativo + e-mail branded)
          try {
            const { data: buyer } = await supabaseAdmin
              .from("users")
              .select("auth_user_id, email, name")
              .eq("id", original.sender_id)
              .maybeSingle();
            if (buyer?.auth_user_id) {
              const { notifyUserPush } = await import("@/lib/notify-push.server");
              await notifyUserPush(supabaseAdmin, {
                user_id: buyer.auth_user_id,
                actor_id: authUser?.id ?? null,
                type: "listing_reply",
                title: "O vendedor respondeu sua mensagem",
                body: `${original.vendor_name ?? "Vendedor"}: ${replyText.slice(0, 140)}`,
                link: `/mensagens`,
              });
            }
            if (buyer?.email) {
              // Um único e-mail por conversa: as respostas seguintes só
              // aparecem no app (sininho + push).
              const { claimFirstConversationEmail, conversationKey } = await import(
                "@/lib/conversation-email-state.server"
              );
              const first = await claimFirstConversationEmail(
                supabaseAdmin,
                conversationKey(["listing", original.listing_id, buyer.email]),
              );
              if (first) {
                const { sendListingReplyEmail } = await import("@/lib/branded-notifications.server");
                await sendListingReplyEmail({
                  to: buyer.email, buyerName: buyer.name,
                  vendorName: original.vendor_name ?? "Vendedor",
                  listingTitle: original.listing_title ?? "seu anúncio",
                  reply: replyText,
                });
              }
            }
          } catch (e) { console.error("notify buyer reply failed:", e); }

          return Response.json({ ok: true, message: updated });
        }

        // ── (B) Nova mensagem (comprador → vendedor) ──────────────────
        if (!body?.listingId || !body?.content) {
          return Response.json({ error: "Dados inválidos" }, { status: 400 });
        }
        const vendorWpId = body.vendorWpId ? Number(body.vendorWpId) : null;

        // Detecta se quem está enviando é o VENDEDOR do anúncio (follow-up),
        // para diferenciar o texto do e-mail/push e o remetente lógico.
        let isVendorFollowup = false;
        const myEmail = authUser?.email ?? null;
        if (myEmail) {
          const { vendorWpIds, listingIds } = await resolveVendorAccess(supabaseAdmin, myEmail);
          if (
            (vendorWpId != null && vendorWpIds.has(vendorWpId)) ||
            listingIds.has(Number(body.listingId))
          ) {
            isVendorFollowup = true;
          }
        }

        // Quando o cliente informa a conversa (resposta do vendedor a um
        // comprador específico), validamos a participação e fixamos o
        // comprador — sem isso o vendedor responderia sempre ao 1º comprador.
        let convId: string | null = body.conversationId ? String(body.conversationId) : null;
        let convBuyerId: number | null = null;
        if (convId) {
          const { data: convRows } = await supabaseAdmin
            .from("listing_messages")
            .select("conversation_id, buyer_id, recipient_id, sender_id, listing_id, vendor_wp_id")
            .eq("conversation_id", convId)
            .limit(50);
          const rows = (convRows ?? []) as ListingMessageRow[];
          const participates =
            isVendorFollowup ||
            rows.some(
              (r) => r.sender_id === appUserId || r.buyer_id === appUserId || r.recipient_id === appUserId,
            );
          if (rows.length === 0 || !participates) {
            return Response.json({ error: "Conversa não encontrada" }, { status: 403 });
          }
          convBuyerId = rows.find((r) => r.buyer_id != null)?.buyer_id ?? null;
        }

        const { data: inserted, error } = await supabaseAdmin
          .from("listing_messages")
          .insert({
            ...(convId ? { conversation_id: convId } : {}),
            ...(convBuyerId != null ? { buyer_id: convBuyerId } : {}),
            listing_id: Number(body.listingId),
            listing_title: body.listingTitle ?? null,
            listing_image: body.listingImage ?? null,
            sender_id: appUserId,
            vendor_wp_id: vendorWpId,
            vendor_name: body.vendorName ?? null,
            content: String(body.content).slice(0, 4000),
            obd_report_json: (body.obdReportJson ?? null) as never,
          })
          .select("*")
          .maybeSingle();
        if (error) return Response.json({ error: error.message }, { status: 500 });

        // Se é follow-up do vendedor, notificar o comprador original (não o próprio vendedor).
        if (isVendorFollowup) {
          try {
              let buyerAppId: number | null = convBuyerId;
              if (!buyerAppId) {
                const { data: firstMsg } = await supabaseAdmin
                  .from("listing_messages")
                  .select("sender_id")
                  .eq("listing_id", Number(body.listingId))
                  .neq("sender_id", appUserId)
                  .order("created_at", { ascending: true })
                  .limit(1)
                  .maybeSingle();
                buyerAppId = (firstMsg?.sender_id as number | undefined) ?? null;
              }
              if (buyerAppId) {
                const { data: buyer } = await supabaseAdmin
                .from("users")
                .select("auth_user_id, email, name")
                .eq("id", buyerAppId)
                .maybeSingle();
              const listingTitle = body.listingTitle ?? `Anúncio #${body.listingId}`;
              // A notificação app/push desta mensagem contínua é criada pelo
              // trigger do banco em `listing_messages`, antes da resposta HTTP.
              // Mantemos aqui apenas o e-mail branded para evitar duplicidade.
              if (buyer?.email) {
                const { claimFirstConversationEmail, conversationKey } = await import(
                  "@/lib/conversation-email-state.server"
                );
                const first = await claimFirstConversationEmail(
                  supabaseAdmin,
                  conversationKey(["listing", body.listingId, buyer.email]),
                );
                if (first) {
                  const { sendListingReplyEmail } = await import("@/lib/branded-notifications.server");
                  await sendListingReplyEmail({
                    to: buyer.email, buyerName: buyer.name,
                    vendorName: body.vendorName ?? "Vendedor",
                    listingTitle,
                    reply: String(body.content),
                  });
                }
              }
              }
          } catch (e) { console.error("vendor follow-up notify failed:", e); }
          return Response.json({ ok: true, message: inserted });
        }

        // ── E-mail/admin pós-inserção ────────────────────────────────
        // A notificação in-app/push nativo é criada sincronicamente pelo
        // trigger do banco em `listing_messages`. Não usamos fire-and-forget
        // aqui para evitar que o Worker descarte tarefas após enviar a resposta.
        try {
            // (import de sendMail removido — usamos helpers branded)
            const { notifyAdmin } = await import("@/lib/admin-notify.server");
            const senderEmail = authUser?.email ?? "—";
            const senderName =
              (authUser?.user_metadata?.name as string) ||
              (authUser?.user_metadata?.full_name as string) ||
              senderEmail.split("@")[0];
            const listingTitle = body.listingTitle ?? `Anúncio #${body.listingId}`;
            const listingUrl = `https://hub.volticar.com.br/classificados/${body.listingId}`;

            // Lookup vendor email pelo anúncio importado; fallback para mapa manual.
            const vendorEmail = await findVendorEmail(supabaseAdmin, body.listingId, vendorWpId);

            if (vendorEmail) {
              // Um único e-mail por conversa (anúncio + remetente): a primeira
              // mensagem avisa por e-mail, as próximas só no app.
              const { claimFirstConversationEmail, conversationKey } = await import(
                "@/lib/conversation-email-state.server"
              );
              const first = await claimFirstConversationEmail(
                supabaseAdmin,
                conversationKey(["listing", body.listingId, vendorEmail, senderEmail]),
              );
              if (first) {
                const { sendListingMessageEmail } = await import("@/lib/branded-notifications.server");
                await sendListingMessageEmail({
                  to: vendorEmail,
                  vendorName: body.vendorName ?? null,
                  senderName, senderEmail,
                  listingTitle, listingId: body.listingId as any,
                  content: String(body.content),
                  isFirst: true,
                });
              }
            }

            await notifyAdmin({
              kind: "listing_created",
              title: `Mensagem em: ${listingTitle}`,
              details: {
                Anúncio: listingTitle,
                "ID anúncio": body.listingId,
                Vendedor: body.vendorName ?? "—",
                "Email vendedor": vendorEmail ?? "(não cadastrado)",
                De: `${senderName} <${senderEmail}>`,
                Mensagem: String(body.content).slice(0, 500),
              },
            });
        } catch (e) {
          console.error("listing-messages post-insert dispatch failed:", e);
        }

        // ── Integração CRM por e-mail (por usuário/vendedor) ─────────
        // Espelha a mensagem para o CRM configurado pelo vendedor no
        // painel "Integrações CRM". Idempotente por listing_message_id.
        try {
          if (inserted?.id) {
            const { dispatchCrmLeadForMessage } = await import("@/lib/crm-lead-dispatch.server");
            await dispatchCrmLeadForMessage(supabaseAdmin, inserted.id);
          }
        } catch (e) {
          console.error("[crm] dispatch lead failed:", e);
        }

        return Response.json({ ok: true, message: inserted });
      },
    },
  },
});
