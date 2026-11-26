// Server-only helpers para stats de classificados.
// Enviado para o dono do anúncio a cada dezena de views REAIS.
// O multiplicador (view_multiplier) é aplicado apenas na EXIBIÇÃO ao usuário —
// nunca aparece nos logs de e-mail, nem no dashboard do proprietário.

export async function getViewMultiplier(): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "listing_view_multiplier")
    .maybeSingle();
  const raw = (data as any)?.value;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 5;
}

export async function setViewMultiplier(n: number, actor: string | null): Promise<void> {
  const value = Math.max(1, Math.min(100, Math.floor(n)));
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("app_settings")
    .upsert({ key: "listing_view_multiplier", value, updated_at: new Date().toISOString(), updated_by: actor }, { onConflict: "key" });
}

/**
 * Chamado quando a contagem REAL de views atinge um múltiplo de 10.
 * Resolve o dono do anúncio via `external_listings` e envia um e-mail
 * de celebração informando a contagem VISÍVEL (multiplicada).
 */
export async function maybeNotifyListingViewMilestone(listingId: string, realCount: number): Promise<void> {
  if (realCount <= 0 || realCount % 10 !== 0) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // Deduplica: só envia se cruzou nova dezena
  const { data: state } = await supabaseAdmin
    .from("listing_view_email_state")
    .select("last_notified_count")
    .eq("listing_id", listingId)
    .maybeSingle();
  const last = (state as any)?.last_notified_count ?? 0;
  if (realCount <= last) return;

  // Resolve owner + título do anúncio
  const wpIdNum = Number(listingId);
  if (!Number.isFinite(wpIdNum)) return;
  const { data: listing } = await supabaseAdmin
    .from("external_listings")
    .select("wp_id, owner_email, title, permalink, brand, model, year")
    .eq("wp_id", wpIdNum)
    .maybeSingle();
  if (!listing || !(listing as any).owner_email) {
    // marca mesmo assim para não reprocessar
    await supabaseAdmin.from("listing_view_email_state").upsert({
      listing_id: listingId, last_notified_count: realCount, updated_at: new Date().toISOString(),
    }, { onConflict: "listing_id" });
    return;
  }

  const multiplier = await getViewMultiplier();
  const displayedCount = realCount * multiplier;
  const title = (listing as any).title || `${(listing as any).brand ?? ""} ${(listing as any).model ?? ""} ${(listing as any).year ?? ""}`.trim() || "Seu anúncio";
  const permalink = (listing as any).permalink || "https://hub.volticar.com.br/classificados";
  const to = String((listing as any).owner_email).trim().toLowerCase();

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;background:#ffffff;color:#111">
      <h1 style="color:#0ea5e9;margin:0 0 12px">🎉 Seu anúncio bombou!</h1>
      <p style="font-size:15px;line-height:1.5;margin:0 0 16px">
        Boas notícias! O seu anúncio <strong>${escapeHtml(title)}</strong> acaba de atingir
        <strong style="color:#0ea5e9">${displayedCount.toLocaleString("pt-BR")} visualizações</strong> na VoltiCar.
      </p>
      <p style="font-size:14px;line-height:1.5;color:#374151;margin:0 0 20px">
        Cada dezena é um bom sinal de interesse — mantenha o anúncio com fotos atualizadas e responda rápido às mensagens para não perder oportunidades.
      </p>
      <a href="${escapeHtml(permalink)}" style="display:inline-block;background:#0ea5e9;color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700">
        Ver meu anúncio
      </a>
      <p style="font-size:12px;color:#9ca3af;margin:24px 0 0">
        VoltiCar • hub.volticar.com.br
      </p>
    </div>
  `;

  try {
    const { sendMail } = await import("@/lib/email.server");
    await sendMail({
      to,
      subject: `🎉 Seu anúncio já tem ${displayedCount.toLocaleString("pt-BR")} visualizações na VoltiCar!`,
      html,
      label: "listing_view_milestone",
    });
  } catch (e) {
    // não bloqueia o pipeline
    console.error("[listing-stats] milestone email failed", e);
  }

  await supabaseAdmin.from("listing_view_email_state").upsert({
    listing_id: listingId, last_notified_count: realCount, updated_at: new Date().toISOString(),
  }, { onConflict: "listing_id" });
}

function escapeHtml(s: string) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}