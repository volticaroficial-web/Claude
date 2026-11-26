/**
 * Verificação de nova versão do app (Android/iOS).
 *
 * Compara a versão instalada com a política definida no painel admin:
 *  - abaixo da versão MÍNIMA  → aviso obrigatório (bloqueante, com botão da loja)
 *  - abaixo da RECOMENDADA    → aviso leve, uma vez por versão
 * No navegador é no-op.
 */
import { isNative, isIOS } from "@/lib/native/platform";
import { getDeviceMeta } from "@/lib/native/device-info";
import { compareVersions } from "@/lib/version-compare";
import { getAppVersionPolicy } from "@/lib/app-version.functions";

export type AppUpdateState = {
  required: boolean;
  available: boolean;
  current: string;
  latest: string;
  storeUrl: string;
};

const SEEN_KEY = "volticar:update-seen";

export async function checkAppUpdate(): Promise<AppUpdateState | null> {
  try {
    if (!isNative()) return null;
    const meta = await getDeviceMeta();
    if (!meta.app_version) return null;
    const policy = await getAppVersionPolicy();
    const plat = isIOS() ? "ios" : "android";
    const conf = policy[plat];
    if (!conf) return null;

    const required = !!conf.min && compareVersions(meta.app_version, conf.min) < 0;
    const available = !!conf.latest && compareVersions(meta.app_version, conf.latest) < 0;
    if (!required && !available) return null;

    const state: AppUpdateState = {
      required,
      available,
      current: meta.app_version,
      latest: conf.latest || conf.min,
      storeUrl: conf.url,
    };

    if (!required) {
      // aviso leve: só uma vez por versão publicada
      try {
        if (localStorage.getItem(SEEN_KEY) === state.latest) return null;
        localStorage.setItem(SEEN_KEY, state.latest);
      } catch {
        /* ignore */
      }
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("volticar:app-update", { detail: state }));
    }
    return state;
  } catch (e) {
    console.warn("[app-update] verificação falhou", e);
    return null;
  }
}
