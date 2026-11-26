declare global {
  interface Window {
    MercadoPago?: new (publicKey: string, options?: { locale?: string }) => {
      checkout: (opts: { preference: { id: string } }) => { open: () => void };
    };
  }
}

function loadSdk(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window.MercadoPago === "function") { resolve(); return; }
    const existing = document.querySelector('script[src*="sdk.mercadopago.com"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", reject);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://sdk.mercadopago.com/js/v2";
    script.onload = () => resolve();
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export async function openMpCheckoutModal(publicKey: string, preferenceId: string): Promise<void> {
  await loadSdk();
  if (!window.MercadoPago) throw new Error("SDK do Mercado Pago não carregou.");
  const mp = new window.MercadoPago(publicKey, { locale: "pt-BR" });
  const checkout = mp.checkout({ preference: { id: preferenceId } });
  checkout.open();
}
