/**
 * Banner sugerindo instalar o app nativo (Android via Play Store, iOS via
 * App Store). Não aparece:
 * - dentro do Capacitor (já está no app)
 * - se `getInstalledRelatedApps()` detectar o app instalado (Android)
 * - se já está em modo standalone (PWA/atalho)
 * - se o usuário fechou o banner (localStorage, por plataforma)
 */
import { useEffect, useState } from "react";
import { X, Download } from "lucide-react";
import { trackAdsConversion } from "@/lib/gtag";

const DISMISS_KEY_PREFIX = "volticar:install-dismissed:";
const STORE_URL = {
  android: "https://play.google.com/store/apps/details?id=br.com.volticar.hub",
  ios: "https://apps.apple.com/br/app/volticar/id6791201667",
} as const;

type Target = "android" | "ios";

export function AppInstallBanner() {
  const [target, setTarget] = useState<Target | null>(null);

  useEffect(() => {
    (async () => {
      try {
        if (typeof window === "undefined") return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((window as any).Capacitor?.isNativePlatform?.()) return;

        const ua = navigator.userAgent || "";
        const isAndroid = /android/i.test(ua);
        // iPadOS 13+ se identifica como Mac com touch.
        const isIos =
          /iphone|ipod|ipad/i.test(ua) ||
          (/macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
        const plat: Target | null = isAndroid ? "android" : isIos ? "ios" : null;
        if (!plat) return;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const nav = navigator as any;
        if (typeof nav.getInstalledRelatedApps === "function") {
          try {
            const apps = await nav.getInstalledRelatedApps();
            if (Array.isArray(apps) && apps.length > 0) return;
          } catch {
            /* ignore */
          }
        }
        if (window.matchMedia?.("(display-mode: standalone)").matches) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((navigator as any).standalone === true) return;
        if (localStorage.getItem(DISMISS_KEY_PREFIX + plat) === "1") return;
        setTarget(plat);
      } catch {
        /* ignore */
      }
    })();
  }, []);

  if (!target) return null;

  const remember = () => {
    try {
      localStorage.setItem(DISMISS_KEY_PREFIX + target, "1");
    } catch {
      /* ignore */
    }
  };
  const dismiss = () => {
    remember();
    setTarget(null);
  };

  return (
    <div className="fixed top-24 left-4 right-4 z-[900] md:top-28 md:left-auto md:right-4 md:max-w-sm">
      <div className="rounded-xl border border-primary/40 bg-background/90 backdrop-blur-xl shadow-2xl p-3 flex items-center gap-3">
        <div className="shrink-0 rounded-lg bg-primary/15 p-2">
          <Download className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold leading-tight">Baixe o app VoltiCar</p>
          <p className="text-xs text-muted-foreground leading-tight mt-0.5">
            {target === "ios"
              ? "Disponível na App Store para iPhone e iPad"
              : "Melhor experiência no seu Android"}
          </p>
        </div>
        <a
          href={STORE_URL[target]}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
          onClick={() => { remember(); trackAdsConversion("app_store_click"); }}
        >
          Instalar
        </a>
        <button
          onClick={dismiss}
          aria-label="Fechar"
          className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
