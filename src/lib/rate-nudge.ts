/**
 * Lógica de negócio para solicitar avaliação in-app.
 *
 * Regras:
 * - Só executa dentro do app nativo (Capacitor).
 * - Na primeira abertura do app, pede a avaliação logo de cara.
 * - Mínimo 60 dias desde a última solicitação.
 * - Disparado por ações positivas (triggers).
 * - Respeita "não perguntar novamente".
 */
import { RateApp } from "@/lib/native/rate-app";
import { isNative } from "@/lib/native/platform";

const K_FIRST_OPEN = "volticar:rate:first-open";
const K_LAST_ASKED = "volticar:rate:last-asked";
const K_DO_NOT_ASK = "volticar:rate:do-not-ask";
const K_TRIGGER_COUNT = "volticar:rate:trigger-count";

const MS_DAY = 24 * 60 * 60 * 1000;
const COOLDOWN_DAYS = 60;
/** Atraso antes de pedir avaliação na primeira abertura (deixa o app renderizar). */
const FIRST_OPEN_DELAY_MS = 60000;

export type RateTrigger =
  | "app_open"
  | "vehicle_added"
  | "obd_session_completed"
  | "station_visited"
  | "service_saved";

function safeGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}

function safeSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
}

function canAsk(): boolean {
  if (!isNative()) return false;
  if (safeGet(K_DO_NOT_ASK) === "1") return false;

  const lastAsked = Number(safeGet(K_LAST_ASKED) || 0);
  if (lastAsked && Date.now() - lastAsked < COOLDOWN_DAYS * MS_DAY) {
    return false;
  }

  return true;
}

/**
 * Boot do app nativo: registra a primeira abertura e, se for a primeira vez,
 * já solicita a avaliação. Depois disso o fluxo volta a depender das ações
 * positivas do usuário, sempre respeitando o cooldown de 60 dias.
 */
export function initRateNudge() {
  if (!isNative()) return;
  const isFirstOpen = !safeGet(K_FIRST_OPEN);
  if (isFirstOpen) safeSet(K_FIRST_OPEN, String(Date.now()));
  if (!isFirstOpen) return;
  // Delay significantly after first open to not annoy the user
  setTimeout(() => {
    void maybeRequestReview("app_open");
  }, FIRST_OPEN_DELAY_MS);
}

/** Dispara o fluxo de review se todas as condições forem atendidas. */
export async function maybeRequestReview(trigger: RateTrigger): Promise<boolean> {
  if (!canAsk()) return false;

  const count = Number(safeGet(K_TRIGGER_COUNT) || 0) + 1;
  safeSet(K_TRIGGER_COUNT, String(count));

  try {
    const { flowShown } = await RateApp.requestReview();
    if (flowShown) {
      safeSet(K_LAST_ASKED, String(Date.now()));
    }
    return flowShown;
  } catch (e) {
    console.warn("[rate-nudge] requestReview failed:", e);
    return false;
  }
}

/** Marca para nunca mais perguntar (ex.: usuário explicitamente recusou). */
export function neverAskAgain() {
  safeSet(K_DO_NOT_ASK, "1");
}

/**
 * Avaliação a pedido do usuário (botão "Avaliar o app").
 * Tenta o fluxo nativo; se a loja não exibir (cota da Apple/Google),
 * abre a página do app na loja.
 */
export async function openStoreReview(): Promise<void> {
  const iosUrl = "https://apps.apple.com/br/app/volticar/id6791201667?action=write-review";
  const androidUrl = "https://play.google.com/store/apps/details?id=br.com.volticar.hub";
  try {
    if (isNative()) {
      const { flowShown } = await RateApp.requestReview();
      safeSet(K_LAST_ASKED, String(Date.now()));
      if (flowShown) return;
    }
  } catch (e) {
    console.warn("[rate-nudge] fluxo nativo indisponível", e);
  }
  try {
    const { isIOS } = await import("@/lib/native/platform");
    const url = isIOS() ? iosUrl : androidUrl;
    window.open(url, "_blank", "noopener,noreferrer");
  } catch {
    /* ignore */
  }
}
