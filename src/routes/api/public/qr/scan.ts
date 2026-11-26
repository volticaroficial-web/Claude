/**
 * Endpoint público de rastreamento de QR Code.
 * POST: registra um scan/pageview/conversion.
 * Não exige auth — é beacon do cliente. Anti-flood: 1 scan por session_id+campaign.
 */
import { createFileRoute } from "@tanstack/react-router";

type Body = {
  kind?: "scan" | "pageview" | "conversion";
  session_id: string;
  campaign_slug?: string;
  referer?: string | null;
  language?: string | null;
  user_agent?: string | null;
  screen?: string | null;
  timezone?: string | null;
  is_pwa?: boolean;
  landed_path?: string | null;
  confidence?: "high" | "medium" | "low";
  device_type?: string | null;
  os?: string | null;
  browser?: string | null;
  // conversion fields
  conversion_kind?: string;
  ref_id?: string;
  amount_cents?: number;
  metadata?: Record<string, unknown>;
};

function detectDevice(ua: string) {
  const u = (ua || "").toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(u)) return "tablet";
  if (/mobi|iphone|android.*mobile|phone/.test(u)) return "mobile";
  return "desktop";
}
function detectOS(ua: string) {
  const u = ua || "";
  if (/iPhone|iPad|iPod/.test(u)) return "iOS";
  if (/Android/.test(u)) return "Android";
  if (/Windows/.test(u)) return "Windows";
  if (/Mac OS X/.test(u)) return "macOS";
  if (/Linux/.test(u)) return "Linux";
  return "Outro";
}
function detectBrowser(ua: string) {
  const u = ua || "";
  if (/Edg\//.test(u)) return "Edge";
  if (/Chrome\//.test(u) && !/Chromium/.test(u)) return "Chrome";
  if (/Firefox\//.test(u)) return "Firefox";
  if (/Safari\//.test(u) && !/Chrome/.test(u)) return "Safari";
  if (/SamsungBrowser/.test(u)) return "Samsung";
  return "Outro";
}

export const Route = createFileRoute("/api/public/qr/scan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Body;
        try {
          body = (await request.json()) as Body;
        } catch {
          return Response.json({ ok: false, error: "invalid body" }, { status: 400 });
        }
        if (!body.session_id) {
          return Response.json({ ok: false, error: "missing session_id" }, { status: 400 });
        }

        const ua = body.user_agent || request.headers.get("user-agent") || "";
        const ip =
          request.headers.get("cf-connecting-ip") ||
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          request.headers.get("x-real-ip") ||
          null;
        const country = request.headers.get("cf-ipcountry") || null;
        const region = request.headers.get("cf-region") || null;
        const city = request.headers.get("cf-ipcity") || null;
        const lat = request.headers.get("cf-iplatitude");
        const lng = request.headers.get("cf-iplongitude");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Campanha alvo: por slug, ou primeira ativa.
        const nowIso = new Date().toISOString();
        let campaign: { id: number; name: string; notify_admin_each_scan: boolean; notify_admin_conversions: boolean } | null = null;
        if (body.campaign_slug) {
          const { data } = await supabaseAdmin
            .from("qr_campaigns")
            .select("id,name,notify_admin_each_scan,notify_admin_conversions")
            .eq("slug", body.campaign_slug)
            .maybeSingle();
          campaign = (data as any) ?? null;
        }
        if (!campaign) {
          const { data } = await supabaseAdmin
            .from("qr_campaigns")
            .select("id,name,notify_admin_each_scan,notify_admin_conversions,starts_at,ends_at")
            .lte("starts_at", nowIso)
            .gte("ends_at", nowIso)
            .order("starts_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          campaign = (data as any) ?? null;
        }

        const kind = body.kind ?? "scan";

        // CONVERSÃO
        if (kind === "conversion") {
          // tenta achar último scan da sessão
          const { data: lastScan } = await supabaseAdmin
            .from("qr_scans")
            .select("id, campaign_id, auth_user_id")
            .eq("session_id", body.session_id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          const scanRow = lastScan as any;
          if (!scanRow) return Response.json({ ok: true, skipped: "no_scan_for_session" });

          await supabaseAdmin.from("qr_scan_conversions").insert({
            scan_id: scanRow.id,
            session_id: body.session_id,
            campaign_id: scanRow.campaign_id,
            auth_user_id: scanRow.auth_user_id ?? null,
            kind: body.conversion_kind || "other",
            ref_id: body.ref_id ?? null,
            amount_cents: body.amount_cents ?? null,
            metadata: (body.metadata as any) ?? null,
          });

          if (campaign?.notify_admin_conversions) {
            try {
              const { notifyAdmin } = await import("@/lib/admin-notify.server");
              await notifyAdmin({
                kind: "review_created",
                title: `🎯 Conversão QR: ${body.conversion_kind}`,
                details: {
                  Campanha: campaign.name,
                  Tipo: body.conversion_kind || "other",
                  Sessão: body.session_id,
                  Referência: body.ref_id ?? "—",
                },
              });
            } catch (e) {
              console.error("[qr] notifyAdmin conversion failed", e);
            }
          }
          return Response.json({ ok: true, conversion: true });
        }

        // SCAN / PAGEVIEW
        // Se já existe um scan dessa sessão na campanha, rebaixa para pageview
        // para que cada acesso seja registrado.
        let effectiveKind: "scan" | "pageview" = kind === "pageview" ? "pageview" : "scan";
        if (kind === "scan" && campaign) {
          const { data: existing } = await supabaseAdmin
            .from("qr_scans")
            .select("id")
            .eq("session_id", body.session_id)
            .eq("campaign_id", campaign.id)
            .eq("kind", "scan")
            .limit(1)
            .maybeSingle();
          if (existing) effectiveKind = "pageview";
        }

        const insertRow = {
          campaign_id: campaign?.id ?? null,
          session_id: body.session_id,
          kind: effectiveKind,
          ip,
          user_agent: ua,
          referer: body.referer ?? request.headers.get("referer"),
          language: body.language ?? request.headers.get("accept-language"),
          device_type: body.device_type ?? detectDevice(ua),
          os: body.os ?? detectOS(ua),
          browser: body.browser ?? detectBrowser(ua),
          country,
          region,
          city,
          latitude: lat ? Number(lat) : null,
          longitude: lng ? Number(lng) : null,
          confidence: body.confidence ?? (campaign ? "medium" : "low"),
          landed_path: body.landed_path ?? null,
          screen: body.screen ?? null,
          timezone: body.timezone ?? null,
          is_pwa: !!body.is_pwa,
        } as any;

        const { data: inserted, error } = await supabaseAdmin
          .from("qr_scans")
          .insert(insertRow)
          .select("id")
          .single();

        if (error) {
          console.error("[qr] insert failed", error);
          return Response.json({ ok: false, error: error.message }, { status: 500 });
        }

        // Push pro admin apenas no primeiro scan da sessão.
        if (effectiveKind === "scan" && campaign?.notify_admin_each_scan) {
          try {
            const { notifyAdmin } = await import("@/lib/admin-notify.server");
            await notifyAdmin({
              kind: "review_created",
              title: `📲 Novo scan: ${campaign.name}`,
              details: {
                Dispositivo: insertRow.device_type || "—",
                Sistema: insertRow.os || "—",
                Navegador: insertRow.browser || "—",
                Cidade: insertRow.city || "—",
                Estado: insertRow.region || "—",
                País: insertRow.country || "—",
                Confiança: insertRow.confidence,
              },
            });
          } catch (e) {
            console.error("[qr] notifyAdmin scan failed", e);
          }
        }

        return Response.json({ ok: true, scan_id: (inserted as any).id });
      },
      GET: async () => Response.json({ ok: true }),
    },
  },
});
