// WhatsApp do anunciante (cadastro no site principal volticar.com.br).
// Abertura de página: lê SOMENTE a cópia guardada no banco da Hub — nunca faz
// acesso com login ao site principal (isso gerava bloqueios do Solid Security).
// Atualização: refreshSellerPhones(), chamada pela sincronização periódica,
// em fila, com pausa entre pedidos, usando uma única conexão e parando no
// primeiro sinal de bloqueio. Nunca inventa número.

const GATEWAY_URL = "https://connector-gateway.lovable.dev/wordpress";
const REFRESH_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
const GAP_MS = 1500;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function pickPhone(customer: any): string | null {
  const meta: any[] = Array.isArray(customer?.meta_data) ? customer.meta_data : [];
  const metaVal = (key: string) => {
    const v = meta.find((x) => x?.key === key)?.value;
    return typeof v === "string" && v.trim() ? v.trim() : null;
  };
  const candidates = [
    metaVal("vehica_phone"),
    metaVal("billing_cellphone"),
    typeof customer?.billing?.cellphone === "string" ? customer.billing.cellphone.trim() : null,
    typeof customer?.billing?.phone === "string" ? customer.billing.phone.trim() : null,
  ];
  for (const c of candidates) {
    if (c && c.replace(/\D/g, "").length >= 10) return c;
  }
  return null;
}

export async function getSellerPhones(ids: Array<number | null | undefined>) {
  const unique = Array.from(new Set(ids.filter((x): x is number => !!x && Number.isFinite(Number(x)))));
  const out = new Map<number, string | null>();
  if (unique.length === 0) return out;
  try {
    const db = await admin();
    const { data } = await db.from("vehica_seller_phones").select("wp_user_id, phone").in("wp_user_id", unique);
    for (const r of data ?? []) out.set(r.wp_user_id, r.phone);
  } catch (e) {
    console.error("[vehica-seller] leitura falhou:", e);
  }
  return out;
}

export async function refreshSellerPhones(sellerIds: number[], maxPerRun = 25) {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const connKey = process.env.WORDPRESS_API_KEY;
  if (!lovableKey || !connKey) return { checked: 0, stopped: "sem conexão" };

  const db = await admin();
  const unique = Array.from(new Set(sellerIds.filter((x) => Number.isFinite(x) && x > 0)));
  const { data: known } = await db.from("vehica_seller_phones").select("wp_user_id, fetched_at").in("wp_user_id", unique);
  const fresh = new Set(
    (known ?? []).filter((k) => Date.now() - Date.parse(k.fetched_at) < REFRESH_AFTER_MS).map((k) => k.wp_user_id),
  );
  const todo = unique.filter((id) => !fresh.has(id)).slice(0, maxPerRun);

  let checked = 0;
  for (const id of todo) {
    if (checked > 0) await new Promise((r) => setTimeout(r, GAP_MS));
    const res = await fetch(`${GATEWAY_URL}/wp-json/wc/v3/customers/${id}`, {
      headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connKey },
    }).catch(() => null);
    checked++;
    if (res && res.ok) {
      const phone = pickPhone(await res.json());
      await db.from("vehica_seller_phones").upsert({ wp_user_id: id, phone, fetched_at: new Date().toISOString(), last_error: null });
      continue;
    }
    const status = res?.status ?? 0;
    if (status === 404 || status === 400) {
      // Não é cliente da loja: guarda "sem telefone" para não perguntar de novo.
      await db.from("vehica_seller_phones").upsert({ wp_user_id: id, phone: null, fetched_at: new Date().toISOString(), last_error: String(status) });
      continue;
    }
    // Qualquer outro erro pode ser bloqueio do site: para tudo nesta rodada.
    console.error(`[vehica-seller] parada na rodada: ${id} -> ${status}`);
    return { checked, stopped: `HTTP ${status}` };
  }
  return { checked, stopped: null };
}
