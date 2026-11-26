// Cliente-side: dispara eventos de visualização e clique dos anúncios.
// Falha silenciosa — nunca bloqueia UX.

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function trackListingClick(listingId: string | number, type: "whatsapp" | "contact" | "external" | "phone" | "obd_request") {
  try {
    fetch(`${BASE}/api/classificados/${listingId}/click`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
      keepalive: true,
    }).catch(() => {});
  } catch { /* noop */ }
}