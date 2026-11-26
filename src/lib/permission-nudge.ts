/**
 * Nudge de permissão de notificações.
 *
 * Reabre o prompt de permissão em momentos estratégicos (envio/recebimento
 * de mensagem, cadastro de oficina, eletroposto, etc.) até o usuário aceitar.
 *
 * - Se já está "granted", no-op.
 * - Se "denied" (negou de vez no web/SO), no-op silencioso — não dá pra
 *   reabrir o prompt nativo; o usuário precisa ir em Configurações.
 * - Caso contrário, pede de novo, respeitando um cooldown curto por motivo
 *   para não soar como spam dentro do mesmo fluxo.
 */
import { isNative } from "@/lib/native/platform";

const COOLDOWN_MS = 1000 * 60 * 30; // 30 min por "reason"
const STORAGE_KEY = "volticar:perm-nudge";
const LOCATION_KEY = "volticar:perm-nudge-geo";
// Reabrir o prompt a cada retomada do app seria spam: usa janela longa.
const COOLDOWN_OVERRIDES: Record<string, number> = {
  "app-resume": 1000 * 60 * 60 * 24, // 1x por dia
  "app-launch": 1000 * 60 * 60 * 12,
};

type Reason =
  | "send-message"
  | "receive-message"
  | "register-workshop"
  | "register-station"
  | "register-vehicle"
  | "quote-action"
  | "app-launch"
  | "app-resume"
  | "checkin"
  | "save-route"
  | "generic";

function readMap(): Record<string, number> {
  try {
    if (typeof localStorage === "undefined") return {};
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}
function writeMap(m: Record<string, number>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(m));
  } catch {
    /* ignore */
  }
}

export async function nudgePushPermission(reason: Reason = "generic", force = false): Promise<boolean> {
  try {
    // Cooldown por motivo — ignorado quando a pessoa pediu explicitamente.
    const map = readMap();
    const last = map[reason] ?? 0;
    if (!force && Date.now() - last < (COOLDOWN_OVERRIDES[reason] ?? COOLDOWN_MS)) return false;

    if (isNative()) {
      const { PushNotifications } = await import("@capacitor/push-notifications");
      const cur = await PushNotifications.checkPermissions();
      if (cur.receive === "granted") return true;
      if (cur.receive === "denied") return false; // só configurações resolvem
      map[reason] = Date.now();
      writeMap(map);
      const { requestNativePushPermission } = await import("@/lib/native/push");
      await requestNativePushPermission();
      const after = await PushNotifications.checkPermissions();
      return after.receive === "granted";
    }

    // Web
    if (typeof window === "undefined" || !("Notification" in window)) return false;
    const perm = window.Notification.permission;
    if (perm === "granted") return true;
    if (perm === "denied") return false;
    map[reason] = Date.now();
    writeMap(map);
    const result = await window.Notification.requestPermission();
    return result === "granted";
  } catch (e) {
    console.warn("[perm-nudge] falhou", e);
    return false;
  }
}

/**
 * Nudge de permissão de localização (mapa de recarga, oficinas próximas).
 * Se o usuário recusou, reapresenta o pedido a cada 24h em ações que
 * realmente dependem da posição — nunca em looping.
 */
export async function nudgeLocationPermission(): Promise<boolean> {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(LOCATION_KEY) : null;
    const last = raw ? Number(raw) || 0 : 0;
    if (Date.now() - last < 1000 * 60 * 60 * 24) return false;

    if (isNative()) {
      const { Geolocation } = await import("@capacitor/geolocation");
      const cur = await Geolocation.checkPermissions();
      if (cur.location === "granted") return true;
      try {
        localStorage.setItem(LOCATION_KEY, String(Date.now()));
      } catch {
        /* ignore */
      }
      const after = await Geolocation.requestPermissions();
      return after.location === "granted";
    }

    if (typeof navigator === "undefined" || !navigator.geolocation) return false;
    try {
      localStorage.setItem(LOCATION_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
    return await new Promise<boolean>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        () => resolve(true),
        () => resolve(false),
        { timeout: 8000 },
      );
    });
  } catch (e) {
    console.warn("[perm-nudge] localização falhou", e);
    return false;
  }
}
