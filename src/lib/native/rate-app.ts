/**
 * Plugin nativo Capacitor para solicitar review in-app.
 *
 * - Android: Google Play In-App Review API.
 * - iOS: SKStoreReviewController.
 * - Web/PWA: no-op (flowShown: false).
 */
import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";

export interface RateAppPlugin {
  /** Dispara o fluxo nativo de review. Retorna se o fluxo foi apresentado. */
  requestReview(): Promise<{ flowShown: boolean }>;
}

const RateApp = registerPlugin<RateAppPlugin>("RateApp", {
  web: async () => ({
    requestReview: async () => ({ flowShown: false }),
  }),
});

export { RateApp };
