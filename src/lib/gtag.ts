/**
 * Google Ads (gtag.js) — rastreio de acessos e conversões da campanha.
 *
 * A tag base é renderizada no <head> (src/routes/__root.tsx), então ela já
 * conta o carregamento inicial de qualquer página. Este módulo expõe os
 * helpers usados pelo app:
 *   - sendAdsPageView(path): navegação interna (SPA), que o gtag não vê;
 *   - trackAdsConversion(kind, ...): momentos-chave (cadastro, veículo,
 *     anúncio publicado, pagamento aprovado, contato, loja).
 */

export const ADS_TAG_ID = "AW-18382354897";

/**
 * Rótulos das ações de conversão criadas no Google Ads.
 *
 * Cada ação tem um rótulo próprio no formato AW-18382354897/<rótulo>.
 * Preencha o mapa abaixo com o rótulo correspondente. Enquanto um campo
 * estiver vazio aquele evento NÃO é enviado — nada de conversão inventada.
 */
export const ADS_CONVERSION_LABELS: Record<string, string> = {
  signup: "",
  garage_vehicle: "",
  ad_published: "",
  payment_approved: "",
  contact_lead: "",
  app_store_click: "",
};

type GtagFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: GtagFn;
  }
}

function getGtag(): GtagFn | null {
  if (typeof window === "undefined") return null;
  return typeof window.gtag === "function" ? window.gtag : null;
}

/** Envia um evento genérico para o Google Ads (page_view, custom etc.). */
export function gtagEvent(name: string, params: Record<string, unknown> = {}) {
  const gtag = getGtag();
  if (!gtag) return false;
  try {
    gtag("event", name, params);
    return true;
  } catch {
    return false;
  }
}

let lastPagePath: string | null = null;

/** Page view de navegação interna (o config da tag só conta o 1º load). */
export function sendAdsPageView(path: string) {
  // Cada tela é contada uma única vez — evita duplicar quando o roteador
  // avisa da mesma tela mais de uma vez ou quando o React repete o efeito.
  if (!path || path === lastPagePath) return false;
  lastPagePath = path;
  return gtagEvent("page_view", {
    page_path: path,
    page_location: `${window.location.origin}${path}`,
    page_title: document.title,
  });
}

/**
 * Conversão do Google Ads.
 *
 * `kind` é um dos campos de ADS_CONVERSION_LABELS. Sem rótulo preenchido,
 * retorna false e nada é enviado.
 */
export function trackAdsConversion(
  kind: string,
  opts?: { value?: number; currency?: string; label?: string },
): boolean {
  const raw = (opts?.label || ADS_CONVERSION_LABELS[kind] || "").trim();
  if (!raw) return false;
  const send_to = raw.includes("/") ? raw : `${ADS_TAG_ID}/${raw}`;
  const params: Record<string, unknown> = { send_to };
  if (typeof opts?.value === "number" && Number.isFinite(opts.value) && opts.value > 0) {
    params.value = opts.value;
    params.currency = opts.currency ?? "BRL";
  }
  return gtagEvent("conversion", params);
}
