// Server functions leves para disparar e-mails brandeados a partir do client
// quando o insert do dado é feito no browser (ex.: avaliação de eletroposto).
// Cada função apenas lê a referência do registro e envia o e-mail — nunca cria/modifica dados.

import { createServerFn } from "@tanstack/react-start";

// Notifica o dono do eletroposto sobre uma nova avaliação.
// Público (sem auth) porque a avaliação em si é pública (session_id-based).
export const notifyStationReviewCreated = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = d as { reviewId?: number };
    if (!o?.reviewId || !Number.isFinite(o.reviewId)) throw new Error("reviewId inválido");
    return { reviewId: Number(o.reviewId) };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rev } = await supabaseAdmin
      .from("charging_station_reviews")
      .select("station_id, rating, comment, has_defect, defect_type")
      .eq("id", data.reviewId)
      .eq("status", "approved")
      .maybeSingle();
    if (!rev) return { ok: false, reason: "review_not_found" };

    const { data: station } = await supabaseAdmin
      .from("charging_stations")
      .select("name, submitted_by, submitted_by_type, workshop_id")
      .eq("id", rev.station_id)
      .maybeSingle();
    if (!station) return { ok: false, reason: "station_not_found" };

    // Descobre o e-mail do dono:
    // 1) submitted_by (texto) — se contém @ é email, senão tenta como user id
    // 2) fallback: workshop_id -> workshops.owner_user_id -> users.email
    let ownerEmail: string | null = null;
    let ownerName: string | null = null;
    const sb = (station as any).submitted_by as string | null;
    if (sb) {
      if (sb.includes("@")) {
        const { data: u } = await supabaseAdmin
          .from("users").select("email, name").ilike("email", sb).maybeSingle();
        ownerEmail = u?.email ?? sb;
        ownerName = u?.name ?? null;
      } else if (/^\d+$/.test(sb)) {
        const { data: u } = await supabaseAdmin
          .from("users").select("email, name").eq("id", Number(sb)).maybeSingle();
        ownerEmail = u?.email ?? null; ownerName = u?.name ?? null;
      }
    }
    if (!ownerEmail && (station as any).workshop_id) {
      const { data: w } = await supabaseAdmin
        .from("workshops").select("owner_user_id").eq("id", (station as any).workshop_id).maybeSingle();
      if (w?.owner_user_id) {
        const { data: u } = await supabaseAdmin
          .from("users").select("email, name").eq("id", w.owner_user_id).maybeSingle();
        ownerEmail = u?.email ?? null; ownerName = u?.name ?? null;
      }
    }
    if (!ownerEmail) return { ok: false, reason: "no_owner_email" };

    const { sendStationReviewEmail } = await import("./branded-notifications.server");
    await sendStationReviewEmail({
      to: ownerEmail,
      ownerName,
      stationName: (station as any).name ?? "seu eletroposto",
      rating: Number(rev.rating),
      comment: rev.comment,
      hasDefect: !!(rev as any).has_defect,
      defectType: (rev as any).defect_type,
    });

    // Alerta admin se avaliação baixa ou defeito
    if (Number(rev.rating) <= 2 || (rev as any).has_defect) {
      const { notifyAdmin } = await import("./admin-notify.server");
      await notifyAdmin({
        kind: "review_created",
        title: `Avaliação baixa/defeito em ${(station as any).name ?? "eletroposto"}`,
        details: {
          Nota: rev.rating, Comentário: rev.comment ?? "—",
          Defeito: (rev as any).has_defect ? ((rev as any).defect_type ?? "Sim") : "Não",
        },
      });
    }
    return { ok: true };
  });
