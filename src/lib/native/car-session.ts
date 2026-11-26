// Shares the signed-in session with the native Android Auto / CarPlay screens.
// They read "vc_car_token" from Capacitor Preferences (SharedPreferences
// "CapacitorStorage" on Android, UserDefaults "CapacitorStorage." prefix on iOS).
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

export async function syncCarSession(accessToken: string | null): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (accessToken) await Preferences.set({ key: "vc_car_token", value: accessToken });
    else await Preferences.remove({ key: "vc_car_token" });
  } catch { /* best-effort: car screens fall back to public stations */ }
}
