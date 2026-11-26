import { useEffect, useState } from "react";

/**
 * true somente quando rodando dentro do app nativo iOS (Capacitor).
 * Web e Android sempre retornam false — nada muda para eles.
 * Resolvido em useEffect para não quebrar hidratação/SSR.
 */
export function useIsIosApp(): boolean {
  const [isIosApp, setIsIosApp] = useState(false);

  useEffect(() => {
    let alive = true;
    import("@/lib/native/platform")
      .then(({ isNative, isIOS }) => {
        if (alive) setIsIosApp(isNative() && isIOS());
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return isIosApp;
}