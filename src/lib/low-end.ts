/**
 * Detecta aparelhos antigos / de baixo desempenho e marca <html> com
 * a classe `low-end`. O CSS então desliga blur, sombras e animações,
 * que são a principal causa de travamento e fechamento inesperado do
 * app em WebViews antigas (ex.: Xiaomi Redmi Note 10).
 *
 * No-op no servidor.
 */
export function initLowEndMode(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    hardwareConcurrency?: number;
  };

  const memory = typeof nav.deviceMemory === "number" ? nav.deviceMemory : undefined;
  const cores = typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : undefined;

  // Versão do Chrome/WebView embutida no user agent.
  const match = /Chrome\/(\d+)/.exec(navigator.userAgent);
  const chromeVersion = match ? Number(match[1]) : undefined;

  const reducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const lacksModernColor =
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    !CSS.supports("color", "color-mix(in oklab, red 50%, blue)");

  // O app Android roda em uma WebView e mantém mapas, portais e navegação
  // inferior na mesma camada gráfica. Em telas compactas, blur + transições
  // durante a abertura de menus pode exceder a memória de textura mesmo em
  // aparelhos com RAM/CPU razoáveis (ex.: Redmi Note 10). Não afeta o site no
  // navegador nem o app iOS.
  const capacitor = (window as Window & {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  }).Capacitor;
  const compactNativeAndroid =
    capacitor?.isNativePlatform?.() === true &&
    capacitor?.getPlatform?.() === "android" &&
    window.matchMedia("(max-width: 430px)").matches;

  if (compactNativeAndroid) document.documentElement.classList.add("android-compact");

  const lowEnd =
    compactNativeAndroid ||
    (memory !== undefined && memory <= 4) ||
    (cores !== undefined && cores <= 4) ||
    (chromeVersion !== undefined && chromeVersion < 100) ||
    lacksModernColor ||
    reducedMotion;

  if (lowEnd) document.documentElement.classList.add("low-end");
}
