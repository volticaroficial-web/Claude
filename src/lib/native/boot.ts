/**
 * Native app bootstrap — runs once on app start when inside Capacitor.
 *
 * - Configura StatusBar (estilo escuro, fundo preto)
 * - Esconde Splash Screen após app montar
 * - Solicita permissões nativas iniciais (push + localização) antes do cadastro/login
 * - Inicializa nudge de review in-app
 * - No-op completo no navegador web
 */
import { isNative, isIOS, isAndroid } from "./platform";

let booted = false;

export async function bootNative(): Promise<void> {
  if (!isNative() || booted) return;
  booted = true;

  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    // Style.Light = ícones/hora ESCUROS (para header/fundo claro).
    // Nomenclatura Capacitor é contra-intuitiva: Light = conteúdo claro
    // por baixo, então texto escuro. É o que o usuário pediu.
    await StatusBar.setStyle({ style: Style.Light });
    if (!isIOS()) {
      // Android: fundo branco casando com o topo do app; overlay=false
      // faz o sistema reservar o espaço da barra (a hora nunca some
      // por trás do conteúdo, igual ao Safari/Chrome mobile).
      await StatusBar.setBackgroundColor({ color: "#ffffff" });
      await StatusBar.setOverlaysWebView({ overlay: false });
    }
  } catch (err) {
    console.warn("[native] StatusBar setup failed", err);
  }

  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    await SplashScreen.hide({ fadeOutDuration: 200 });
  } catch (err) {
    console.warn("[native] SplashScreen.hide failed", err);
  }

  // Solicita permissão de push automaticamente no primeiro boot (iOS e Android).
  // Se o usuário recusar, `nudgePushPermission` reapresenta em momentos-chave
  // (adicionar veículo, enviar mensagem, cadastrar oficina/eletroposto, etc.).
  // Localização continua sob demanda (mapa/obter localização).
  try {
    const { requestNativePushPermission } = await import("./push");
    // Fire-and-forget: não bloqueia o boot se o usuário demorar a responder.
    void requestNativePushPermission().catch((e) =>
      console.warn("[native] push permission/register falhou", e),
    );
  } catch (err) {
    console.warn("[native] push module load failed", err);
  }

  // Inicializa contador de first-open para review in-app.
  try {
    const { initRateNudge } = await import("@/lib/rate-nudge");
    initRateNudge();
  } catch (err) {
    console.warn("[native] rate nudge init failed", err);
  }

  // Registra a instalação/abertura deste aparelho (medição interna de downloads).
  try {
    const { trackInstallOnce } = await import("./install-tracking");
    void trackInstallOnce();
  } catch (err) {
    console.warn("[native] install tracking init failed", err);
  }

  // Verifica se há versão nova publicada na loja (aviso leve ou obrigatório).
  try {
    const { checkAppUpdate } = await import("@/lib/app-update");
    void checkAppUpdate();
  } catch (err) {
    console.warn("[native] app update check failed", err);
  }

  // Deep links: ao receber appUrlOpen, navega para o path correspondente.
  try {
    const { App } = await import("@capacitor/app");
    App.addListener("appUrlOpen", (event) => {
      try {
        const url = new URL(event.url);
        const path = url.pathname + url.search + url.hash;
        if (path && typeof window !== "undefined") {
          window.location.href = path;
        }
      } catch {
        /* ignore malformed URLs */
      }
    });

    // Android: primeiro fecha menu/modal aberto; depois respeita o histórico.
    // Na raiz, minimiza em vez de encerrar abruptamente o processo.
    if (isAndroid()) {
      App.addListener("backButton", ({ canGoBack }) => {
        const openOverlay = document.querySelector<HTMLElement>(
          '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
        );
        if (openOverlay) {
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
          return;
        }
        if (canGoBack) {
          window.history.back();
          return;
        }
        void App.minimizeApp();
      });
    }
    App.addListener("appStateChange", ({ isActive }) => {
      if (!isActive) return;
      import("./push")
        .then(({ refreshNativePushRegistration }) => refreshNativePushRegistration())
        .catch((error) => console.warn("[native] push refresh falhou", error));
      // Se o usuário recusou antes, reapresenta o pedido de tempos em tempos.
      import("@/lib/permission-nudge")
        .then(({ nudgePushPermission }) => nudgePushPermission("app-resume"))
        .catch(() => {});
      // Verifica se existe versão nova publicada na loja.
      import("@/lib/app-update")
        .then(({ checkAppUpdate }) => checkAppUpdate())
        .catch(() => {});
    });
  } catch (err) {
    console.warn("[native] App listener failed", err);
  }
}
