// Filtro de receita Mercado Pago.
// Só entram em `payments` transações em que a conta VoltiCar é a RECEBEDORA
// de um pagamento real. Compras pessoais, transferências de carteira (PIX
// enviado), recargas e valores zerados são ignorados.

const VOLTICAR_COLLECTOR_ID = 279068739;

let cachedCollectorId: number | null = null;

export async function getVolticarCollectorId(): Promise<number> {
  if (cachedCollectorId) return cachedCollectorId;
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return VOLTICAR_COLLECTOR_ID;
  try {
    const res = await fetch("https://api.mercadopago.com/users/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const me = (await res.json()) as any;
      const id = Number(me?.id || 0);
      if (id > 0) {
        cachedCollectorId = id;
        return id;
      }
    }
  } catch {
    /* usa fallback */
  }
  cachedCollectorId = VOLTICAR_COLLECTOR_ID;
  return cachedCollectorId;
}

export type RevenueCheck = { ok: boolean; reason?: string };

export async function checkMpRevenue(payment: any): Promise<RevenueCheck> {
  const operationType = String(payment?.operation_type || "");
  if (operationType && operationType !== "regular_payment") {
    return { ok: false, reason: `operation_type:${operationType}` };
  }

  const amount = Number(payment?.transaction_amount || 0);
  if (!(amount > 0)) return { ok: false, reason: "amount_zero" };

  const collectorId = Number(
    payment?.collector_id ?? payment?.collector?.id ?? 0,
  );
  const expected = await getVolticarCollectorId();
  // Só é receita quando a VoltiCar é explicitamente a recebedora.
  // Compras pessoais feitas com a conta vêm sem collector_id (ou com o de terceiros).
  if (collectorId !== expected) {
    return { ok: false, reason: `collector:${collectorId || "none"}` };
  }

  // Transferência para a própria conta não é venda
  const payerId = Number(payment?.payer?.id ?? 0);
  if (payerId && payerId === expected) {
    return { ok: false, reason: "self_payer" };
  }

  return { ok: true };
}

export async function isMpRevenue(payment: any): Promise<boolean> {
  return (await checkMpRevenue(payment)).ok;
}
