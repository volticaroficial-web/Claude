/**
 * QR Tracker — beacon do cliente.
 *
 * Detecta acessos prováveis vindos do QR Code do panfleto
 * (sem referer, durante a campanha ativa, em mobile) e envia
 * para /api/public/qr/scan. Persiste session_id em localStorage
 * para correlacionar com conversões posteriores.
 */
const SESSION_KEY = "volticar_qr_session_id";
const FIRED_KEY = "volticar_qr_scan_fired";

function uuid() {
  try {
    return crypto.randomUUID();
  } catch {
    return "qr-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
}

export function getQrSessionId(): string {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = uuid();
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return uuid();
  }
}

function isPwa() {
  try {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true
    );
  } catch {
    return false;
  }
}

function inferConfidence(referer: string): "high" | "medium" | "low" {
  // "high" = veio sem referer (típico de scan de QR no panfleto)
  if (!referer) return "high";
  try {
    const u = new URL(referer);
    // Referer da própria origem = navegação interna, não scan novo
    if (u.origin === window.location.origin) return "low";
  } catch { /* ignore */ }
  return "medium";
}

let pinged = false;
export async function trackQrLanding(opts?: { campaignSlug?: string }) {
  if (typeof window === "undefined") return;
  if (pinged) return;
  pinged = true;

  // Throttle curto: 15 min. Se já registrou recentemente, envia como pageview
  // (o servidor sempre grava pageviews, e deduplica apenas o primeiro scan).
  let kind: "scan" | "pageview" = "scan";
  try {
    const last = Number(localStorage.getItem(FIRED_KEY) || 0);
    if (last && Date.now() - last < 15 * 60 * 1000) kind = "pageview";
  } catch { /* ignore */ }

  const referer = document.referrer || "";
  const session_id = getQrSessionId();
  const payload = {
    kind,
    session_id,
    campaign_slug: opts?.campaignSlug,
    referer,
    language: navigator.language,
    user_agent: navigator.userAgent,
    screen: `${window.screen.width}x${window.screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    is_pwa: isPwa(),
    landed_path: window.location.pathname + window.location.search,
    confidence: inferConfidence(referer),
  };

  try {
    const body = JSON.stringify(payload);
    const url = "/api/public/qr/scan";
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon(url, blob);
    } else {
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      });
    }
    localStorage.setItem(FIRED_KEY, String(Date.now()));
  } catch (e) {
    console.warn("[qr] scan beacon failed", e);
  }
}

/**
 * Chamado por fluxos de conversão (signup, anúncio criado,
 * lead enviado, pagamento aprovado etc.).
 */
export async function trackQrConversion(input: {
  kind: string;
  ref_id?: string;
  amount_cents?: number;
  metadata?: Record<string, unknown>;
}) {
  if (typeof window === "undefined") return;
  // Google Ads: a conversão vale para qualquer origem de tráfego (não só QR),
  // por isso é disparada antes do filtro de sessão abaixo.
  try {
    const { trackAdsConversion } = await import("@/lib/gtag");
    trackAdsConversion(input.kind, {
      value: input.amount_cents ? input.amount_cents / 100 : undefined,
      currency: "BRL",
    });
  } catch { /* noop */ }
  try {
    const session_id = localStorage.getItem(SESSION_KEY);
    if (!session_id) return; // sem scan associado, ignora
    await fetch("/api/public/qr/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "conversion",
        session_id,
        conversion_kind: input.kind,
        ref_id: input.ref_id,
        amount_cents: input.amount_cents,
        metadata: input.metadata,
      }),
      keepalive: true,
    });
  } catch (e) {
    console.warn("[qr] conversion beacon failed", e);
  }
}
