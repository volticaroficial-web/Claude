import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { ADS_TAG_ID, sendAdsPageView } from "@/lib/gtag";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "@/hooks/use-auth";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import NotFound from "@/page-components/not-found";
import { FloatingMiniPlayer } from "@/components/obd-pro/floating-mini-player";
import { BootSplash } from "@/components/boot-splash";
import { AppBadgeSync } from "@/components/app-badge-sync";
import { PrefetchWarm } from "@/components/prefetch-warm";
import { ObdLiveChip } from "@/components/obd-live-chip";
import { AppInstallBanner } from "@/components/app-install-banner";
import { AppUpdateBanner } from "@/components/app-update-banner";

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Algo deu errado
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tente recarregar a página ou voltar para o início.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Tentar novamente
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Ir para o início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      // Smart App Banner (Chrome Android): sugere instalar o app da Play Store
      // ao visitar o site em navegador móvel. Aparece automaticamente.
      { name: "google-play-app", content: "app-id=br.com.volticar.hub" },
      { title: "VoltiCar — Veículos Elétricos e Híbridos no Brasil" },
      { name: "description", content: "Classificados de carros elétricos e híbridos, mapa de eletropostos, oficinas especializadas e garagem digital para o seu EV no Brasil." },
      { name: "author", content: "VoltiCar" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "VoltiCar — Veículos Elétricos e Híbridos" },
      { name: "twitter:title", content: "VoltiCar — Veículos Elétricos e Híbridos" },
      { property: "og:description", content: "Classificados de carros elétricos e híbridos, mapa de eletropostos, oficinas especializadas e garagem digital para o seu EV no Brasil." },
      { name: "twitter:description", content: "Classificados de carros elétricos e híbridos, mapa de eletropostos, oficinas especializadas e garagem digital para o seu EV no Brasil." },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/9pDmA2hV2gejhgPiHKPMXiDog632/social-images/social-1784136392013-Logo_atualizada.webp" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/9pDmA2hV2gejhgPiHKPMXiDog632/social-images/social-1784136392013-Logo_atualizada.webp" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", sizes: "any", href: "/favicon.png" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "icon", type: "image/png", sizes: "512x512", href: "/icon-512.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://storage.googleapis.com" },
      { rel: "dns-prefetch", href: "https://storage.googleapis.com" },
      { rel: "preload", as: "image", href: "/logo-voltcar-sm.png", fetchPriority: "high" },
      { rel: "preload", as: "image", href: "/favicon.png", fetchPriority: "low" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "VoltiCar",
          url: "https://hub.volticar.com.br",
          logo: "https://hub.volticar.com.br/favicon.png",
          description: "Hub de mobilidade elétrica no Brasil: classificados de carros elétricos e híbridos, oficinas especializadas, mapa de eletropostos e garagem digital.",
          sameAs: [] as string[],
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "VoltiCar",
          url: "https://hub.volticar.com.br",
          potentialAction: {
            "@type": "SearchAction",
            target: "https://hub.volticar.com.br/classificados?q={search_term_string}",
            "query-input": "required name=search_term_string",
          },
        }),
      },
      // Google Ads — tag de rastreio da campanha de divulgação da hub.
      { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${ADS_TAG_ID}` },
      {
        children: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());

gtag('config', '${ADS_TAG_ID}', { send_page_view: false });`,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  // Navegação interna: a tag só conta o primeiro carregamento, então cada
  // troca de tela envia um page_view próprio para a campanha.
  useEffect(() => {
    // Primeira tela: a configuração acima não envia page_view automático.
    sendAdsPageView(window.location.pathname + window.location.search);
    // Cada troca de tela seguinte envia o seu (a tag só contaria o carregamento).
    const unsubscribe = router.subscribe("onResolved", (event) => {
      const loc = event.toLocation;
      sendAdsPageView(`${loc.pathname}${loc.searchStr ?? ""}`);
    });
    return unsubscribe;
  }, [router]);

  useEffect(() => {
    // Aparelhos antigos/fracos: desliga blur, sombras e animações que
    // travam ou derrubam o app em WebViews desatualizadas.
    import("@/lib/low-end").then((m) => m.initLowEndMode()).catch(() => {});
    // Bootstrap nativo: StatusBar, SplashScreen.hide, deep links.
    // No-op completo no navegador web.
    import("@/lib/native/boot").then((m) => m.bootNative()).catch(() => {});
    // Tornar campos de formulário visíveis quando o teclado virtual abre.
    import("@/lib/keyboard-aware").then((m) => m.initKeyboardAware()).catch(() => {});
    // Destrava o áudio na primeira interação do usuário (necessário em
    // Chrome/Safari/Firefox para tocar som em notificações recebidas).
    import("@/lib/audio-alert").then((m) => m.armAudioUnlock()).catch(() => {});
    // App Lock: se o usuário travou uma tela como inicial, redireciona no
    // boot do app (apenas quando entrou em "/" — não interfere em deep links).
    try {
      if (typeof window !== "undefined" && window.location.pathname === "/") {
        const locked = window.localStorage.getItem("volticar_app_lock_path");
        if (locked && locked !== "/" && locked.startsWith("/")) {
          window.history.replaceState(null, "", locked);
          // Força o router a reconciliar com a nova URL.
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
      }
    } catch { /* ignore */ }
    // QR tracker: registra acesso provável vindo de panfleto/QR.
    import("@/lib/qr-tracker").then((m) => m.trackQrLanding()).catch(() => {});
    // Support nudge: inicializa flags + verifica se usuário já é apoiador.
    import("@/lib/support-nudge").then((m) => m.initSupportNudge()).catch(() => {});
  }, []);


  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Outlet />
          <Toaster position="top-right" />
          <FloatingMiniPlayer />
          <ObdLiveChip />
          <BootSplash />
          <AppBadgeSync />
          <PrefetchWarm />
          <AppInstallBanner />
          <AppUpdateBanner />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
