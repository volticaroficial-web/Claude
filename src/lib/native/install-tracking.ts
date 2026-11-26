/**
 * Medição interna de instalações do app: na primeira abertura de cada
 * aparelho grava um registro; nas seguintes só atualiza a última abertura.
 * No-op completo no navegador web.
 */
import { isNative, platform } from "./platform";

export async function trackInstallOnce(): Promise<void> {
  if (!isNative()) return;
  const plat = platform();
  if (plat !== "ios" && plat !== "android") return;

  try {
    const { Device } = await import("@capacitor/device");
    const { App } = await import("@capacitor/app");
    const info = await Device.getId();
    const deviceInfo = await Device.getInfo().catch(() => null);
    const lang = await Device.getLanguageTag().catch(() => null);
    const appInfo = await App.getInfo().catch(() => null);

    let authUserId: string | null = null;
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      authUserId = data.session?.user?.id ?? null;
    } catch {
      /* sem sessão */
    }

    const { trackAppInstall } = await import("@/lib/app-install.functions");
    await trackAppInstall({
      data: {
        deviceId: info.identifier,
        platform: plat,
        osVersion: deviceInfo?.osVersion ?? null,
        deviceModel: deviceInfo?.model ?? null,
        appVersion: appInfo?.version ?? null,
        buildNumber: appInfo?.build ?? null,
        locale: lang?.value ?? null,
        authUserId,
      },
    });
  } catch (err) {
    console.warn("[native] install tracking falhou", err);
  }
}
