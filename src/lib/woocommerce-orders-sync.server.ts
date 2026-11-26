import { listOrdersModifiedAfter, type WcStore } from "@/lib/wc.server";

const STORES: { store: WcStore; syncKey: string }[] = [
  { store: "pecas", syncKey: "woocommerce_orders" },
  { store: "veiculos", syncKey: "woocommerce_orders_veiculos" },
];

function mapStatus(wc: string): "approved" | "pending" | "rejected" {
  const s = (wc || "").toLowerCase();
  if (s === "completed" || s === "processing") return "approved";
  if (s === "on-hold" || s === "pending") return "pending";
  return "rejected";
}

export async function syncWooCommerceOrders(supabaseAdmin: any) {
  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  yesterday.setUTCHours(0, 0, 0, 0);
  const minIso = yesterday.toISOString();

  const results: any[] = [];

  for (const { store, syncKey } of STORES) {
    try {
      const { data: state } = await supabaseAdmin
        .from("sync_state")
        .select("last_cursor")
        .eq("key", syncKey)
        .maybeSingle();

      const sinceIso = state?.last_cursor && state.last_cursor > minIso ? state.last_cursor : minIso;

      let orders: any[] = [];
      try {
        orders = await listOrdersModifiedAfter(sinceIso, 5, store);
      } catch (e) {
        console.error(`[sync-wc-orders/${store}] wc fetch failed:`, e);
        results.push({ store, ok: false, error: String(e) });
        continue;
      }

      if (orders.length === 0) {
        await supabaseAdmin.from("sync_state").upsert({
          key: syncKey,
          last_run_at: new Date().toISOString(),
          last_cursor: sinceIso,
        });
        results.push({ store, ok: true, seen: 0, upserted: 0 });
        continue;
      }

      const rows = orders.map((o: any) => {
        const items: any[] = o.line_items || [];
        const desc =
          items.map((i) => i.name).filter(Boolean).join(", ").slice(0, 240) ||
          "Pedido WooCommerce";
        const totalCents = Math.round(Number(o.total || 0) * 100);
        const billing = o.billing || {};
        const payerName = [billing.first_name, billing.last_name].filter(Boolean).join(" ").trim() || null;

        return {
          source: "woocommerce" as const,
          entity_ref: `${store}:${o.id}`,
          mp_payment_id: `wc:${store}:${o.id}`,
          status: mapStatus(o.status),
          amount_cents: totalCents,
          method: o.payment_method_title || o.payment_method || null,
          payer_name: payerName,
          payer_email: billing.email || null,
          description: desc,
          paid_at: o.date_paid_gmt
            ? `${o.date_paid_gmt}Z`
            : o.date_completed_gmt
              ? `${o.date_completed_gmt}Z`
              : null,
          workshop_id: null,
        };
      });

      // Detecta pedidos novos (ainda não gravados em payments) para notificar admin
      const ids = rows.map((r) => r.mp_payment_id);
      const { data: existing } = await supabaseAdmin
        .from("payments")
        .select("mp_payment_id")
        .in("mp_payment_id", ids);
      const known = new Set((existing || []).map((e: any) => e.mp_payment_id));
      const newRows = rows.filter((r) => !known.has(r.mp_payment_id));

      const { error } = await supabaseAdmin
        .from("payments")
        .upsert(rows, { onConflict: "mp_payment_id" });

      if (error) {
        console.error(`[sync-wc-orders/${store}] upsert error:`, error);
        results.push({ store, ok: false, error: error.message });
        continue;
      }

      if (newRows.length > 0) {
        const { notifyAdmin } = await import("@/lib/admin-notify.server");
        const storeLabel = store === "veiculos" ? "Loja Veículos" : "Loja Peças";
        for (const r of newRows) {
          const amount = (r.amount_cents / 100).toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
          await notifyAdmin({
            kind: "payment_pending",
            title: `${storeLabel} — Pedido #${r.entity_ref.split(":")[1]}`,
            details: {
              Loja: storeLabel,
              Pedido: r.entity_ref.split(":")[1],
              Valor: `R$ ${amount}`,
              Status: r.status,
              Método: r.method,
              Cliente: r.payer_name,
              Email: r.payer_email,
              Descrição: r.description,
              "Pago em": r.paid_at,
            },
          });
        }
      }


      const maxMod = orders
        .map((o) => o.date_modified_gmt as string)
        .filter(Boolean)
        .sort()
        .pop();
      const newCursor = maxMod ? `${maxMod}Z` : sinceIso;

      await supabaseAdmin.from("sync_state").upsert({
        key: syncKey,
        last_run_at: new Date().toISOString(),
        last_cursor: newCursor,
      });

      results.push({ store, ok: true, seen: orders.length, upserted: rows.length, cursor: newCursor });
    } catch (e) {
      console.error(`[sync-wc-orders/${store}] unexpected:`, e);
      results.push({ store, ok: false, error: String(e) });
    }
  }

  return results;
}