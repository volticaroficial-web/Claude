/**
 * Sincroniza o contador de não lidas com o badge nativo do ícone do app:
 *  - PWA / browsers compatíveis: navigator.setAppBadge / clearAppBadge.
 *  - Capacitor (iOS/Android): @capacitor/push-notifications quando disponível.
 *
 * No-op silencioso em ambientes sem suporte.
 */
import { useEffect } from "react";
import { useMessageUnreadCount } from "@/hooks/use-message-unread-count";
import { useObdAlertUnreadCount } from "@/hooks/use-obd-alert-unread-count";

type NavigatorWithBadge = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

async function setNativeBadge(count: number) {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return;
    const { PushNotifications } = await import("@capacitor/push-notifications");
    // iOS APNs respeita esse contador via aps.badge; Android usa o canal.
    // Limpa entregas antigas quando zera para sumir o ponto.
    if (count <= 0) {
      try { await PushNotifications.removeAllDeliveredNotifications(); } catch { /* ignore */ }
    }
  } catch {
    /* plugin indisponível em web */
  }
}

export function useAppBadge() {
  const messages = useMessageUnreadCount();
  const obdAlerts = useObdAlertUnreadCount();
  const unread = messages + obdAlerts;

  useEffect(() => {
    const nav = (typeof navigator !== "undefined" ? navigator : null) as NavigatorWithBadge | null;
    if (nav) {
      try {
        if (unread > 0 && typeof nav.setAppBadge === "function") {
          void nav.setAppBadge(unread).catch(() => {});
        } else if (typeof nav.clearAppBadge === "function") {
          void nav.clearAppBadge().catch(() => {});
        }
      } catch { /* ignore */ }
    }
    void setNativeBadge(unread);
  }, [unread]);
}
