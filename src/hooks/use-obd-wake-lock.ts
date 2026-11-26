// Mantém a tela ligada enquanto a sessão OBD estiver ativa.
// - Web/PWA: Wake Lock API do navegador.
// - Nativo iOS/Android: @capacitor-community/keep-awake (mantém a tela
//   acesa enquanto o app estiver em foreground).
import { useEffect, useRef } from "react";
import { isNative } from "@/lib/native/platform";

type WakeLockSentinel = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (ev: "release", cb: () => void) => void;
};

export function useObdWakeLock(active: boolean) {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!active) return;

    // Nativo (iOS/Android): usa KeepAwake do Capacitor.
    if (isNative()) {
      let released = false;
      (async () => {
        try {
          const { KeepAwake } = await import("@capacitor-community/keep-awake");
          await KeepAwake.keepAwake();
        } catch {
          /* plugin indisponível: silencia (é best-effort) */
        }
      })();
      return () => {
        if (released) return;
        released = true;
        (async () => {
          try {
            const { KeepAwake } = await import("@capacitor-community/keep-awake");
            await KeepAwake.allowSleep();
          } catch { /* ignore */ }
        })();
      };
    }

    if (typeof navigator === "undefined") return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinel> };
    };
    if (!nav.wakeLock) return;

    let cancelled = false;

    const request = async () => {
      try {
        const s = await nav.wakeLock!.request("screen");
        if (cancelled) {
          s.release().catch(() => {});
          return;
        }
        sentinelRef.current = s;
        s.addEventListener("release", () => {
          if (sentinelRef.current === s) sentinelRef.current = null;
        });
      } catch {
        /* permissão negada ou bateria fraca */
      }
    };

    request();

    const onVis = () => {
      if (document.visibilityState === "visible" && !sentinelRef.current) {
        request();
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      sentinelRef.current?.release().catch(() => {});
      sentinelRef.current = null;
    };
  }, [active]);
}
