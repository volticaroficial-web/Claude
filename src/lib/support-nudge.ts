import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isNative, isIOS } from "@/lib/native/platform";

/**
 * Sutil convite a apoiar a VoltiCar via PIX.
 * Regras (todas em localStorage, sem backend):
 *  - Nunca mostra para quem já apoiou (flag `volticar:supporter`).
 *  - Mínimo 24h após primeiro uso (flag `volticar:first-seen`).
 *  - Máximo 1x por sessão.
 *  - Dispensar ("Agora não"): silencia 7 dias.
 *  - Fechar no X (sem ação): silencia 14 dias.
 *  - Clicar em "Apoiar": silencia 30 dias (intenção registrada).
 *  - Quando confirmar pagamento: marca supporter e para de mostrar.
 */

type Trigger =
  | "vehicle_added"
  | "station_added"
  | "map_opened"
  | "obd_session"
  | "service_saved"
  | "expense_saved";

const K_FIRST = "volticar:first-seen";
const K_LAST = "volticar:support-nudge:last";
const K_COOLDOWN = "volticar:support-nudge:cooldown-days";
const K_SUPPORTER = "volticar:supporter";
const K_SESSION = "volticar:support-nudge:session";
const K_MAP_OPENS = "volticar:map-opens";

const MS_DAY = 24 * 60 * 60 * 1000;

function safeGet(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
function safeSet(k: string, v: string) {
  try { localStorage.setItem(k, v); } catch {}
}
function safeSession(k: string, v?: string) {
  try {
    if (v !== undefined) sessionStorage.setItem(k, v);
    return sessionStorage.getItem(k);
  } catch { return null; }
}

/** Marca o usuário como apoiador (chamado quando pagamento é confirmado). */
export function markAsSupporter() {
  safeSet(K_SUPPORTER, "1");
}

/** Inicializa first-seen e verifica se já é supporter pelo email. */
export async function initSupportNudge() {
  if (!safeGet(K_FIRST)) safeSet(K_FIRST, String(Date.now()));

  // Marca quando pagamento confirma (evento global)
  window.addEventListener("volticar:donation-confirmed", markAsSupporter);

  // Já é supporter? Confere no banco pelo email do usuário logado.
  if (safeGet(K_SUPPORTER) === "1") return;
  try {
    const { data } = await supabase.auth.getUser();
    const email = data?.user?.email?.toLowerCase();
    if (!email) return;
    const { data: rows } = await (supabase as any)
      .from("supporters")
      .select("id")
      .eq("approved", true)
      .ilike("contact", `%${email}%`)
      .limit(1);
    if (rows && rows.length > 0) markAsSupporter();
  } catch {}
}

function canShow(): boolean {
  if (safeGet(K_SUPPORTER) === "1") return false;
  if (safeSession(K_SESSION) === "1") return false;

  const first = Number(safeGet(K_FIRST) || 0);
  if (!first || Date.now() - first < MS_DAY) return false;

  const last = Number(safeGet(K_LAST) || 0);
  const cooldown = Number(safeGet(K_COOLDOWN) || 7);
  if (last && Date.now() - last < cooldown * MS_DAY) return false;

  return true;
}

const MESSAGES: Record<Trigger, { title: string; body: string }> = {
  vehicle_added: {
    title: "💚 Curtindo a garagem?",
    body: "Mantemos tudo gratuito com apoio da comunidade.",
  },
  station_added: {
    title: "💚 Obrigado por colaborar com o mapa!",
    body: "Considere apoiar para mantermos o projeto gratuito.",
  },
  map_opened: {
    title: "💚 Mapa de recarga gratuito",
    body: "Seu apoio mantém os dados atualizados.",
  },
  obd_session: {
    title: "💚 Diagnóstico profissional gratuito",
    body: "Apoie para mantermos o OBD sempre disponível.",
  },
  service_saved: {
    title: "💚 Histórico organizado é poder",
    body: "Apoie a VoltiCar e mantenha tudo gratuito.",
  },
  expense_saved: {
    title: "💚 Controle de gastos sem custo",
    body: "Considere apoiar com um PIX, qualquer valor.",
  },
};

/** Dispara o nudge se as regras permitirem. Para `map_opened`, só a partir da 3ª abertura. */
export function maybeShowSupportNudge(trigger: Trigger) {
  try {
    // App iOS: nenhuma chamada para apoiar/doar (App Store 3.1.1).
    if (isNative() && isIOS()) return;
    if (trigger === "map_opened") {
      const n = Number(safeGet(K_MAP_OPENS) || 0) + 1;
      safeSet(K_MAP_OPENS, String(n));
      if (n < 3) return;
    }
    if (!canShow()) return;

    safeSession(K_SESSION, "1");

    const msg = MESSAGES[trigger];
    // Pequeno delay para não competir com o toast.success da ação
    setTimeout(() => {
      toast(msg.title, {
        description: msg.body,
        duration: 8000,
        action: {
          label: "Apoiar",
          onClick: () => {
            safeSet(K_LAST, String(Date.now()));
            safeSet(K_COOLDOWN, "30");
            window.location.href = "/apoiar";
          },
        },
        cancel: {
          label: "Agora não",
          onClick: () => {
            safeSet(K_LAST, String(Date.now()));
            safeSet(K_COOLDOWN, "7");
          },
        },
        onDismiss: () => {
          // Fechou no X sem ação
          if (!safeGet(K_LAST) || Date.now() - Number(safeGet(K_LAST)) > 60_000) {
            safeSet(K_LAST, String(Date.now()));
            safeSet(K_COOLDOWN, "14");
          }
        },
      });
    }, 1200);
  } catch {}
}
