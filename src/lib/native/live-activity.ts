/**
 * Bridge JS -> plugin Capacitor nativo `VoltiCarLiveActivity` (iOS).
 *
 * No web e no Android e no-op silencioso.
 * No iOS 16.2+ inicia/atualiza/encerra a Live Activity que aparece
 * na Dynamic Island e na Lock Screen enquanto o OBD esta conectado.
 */
import { registerPlugin } from "@capacitor/core";
import { isIOS, isNative } from "./platform";

export type ObdLiveActivityState = {
  rpm?: number;
  speedKmh?: number;
  battery12v?: number;
  socPct?: number;
  coolantC?: number;
  status?: string;
};

interface VoltiCarLiveActivityPlugin {
  isSupported(): Promise<{ supported: boolean; enabled: boolean }>;
  start(options: ObdLiveActivityState & { vehicleLabel: string; deviceName: string }): Promise<{ activityId: string }>;
  update(options: ObdLiveActivityState & { activityId?: string }): Promise<void>;
  end(options?: { activityId?: string; dismissImmediately?: boolean }): Promise<void>;
}

const plugin = registerPlugin<VoltiCarLiveActivityPlugin>("VoltiCarLiveActivity");

let activityId: string | null = null;
let startInFlight = false;

function available(): boolean {
  return isNative() && isIOS();
}

export async function startObdLiveActivity(opts: { vehicleLabel: string; deviceName: string } & ObdLiveActivityState) {
  if (!available() || startInFlight || activityId) return;
  startInFlight = true;
  try {
    const sup = await plugin.isSupported().catch(() => ({ supported: false, enabled: false }));
    if (!sup.supported || !sup.enabled) return;
    const res = await plugin.start({ status: "Conectado", ...opts });
    activityId = res?.activityId ?? null;
  } catch {
    /* silencioso — enhancement, nao pode quebrar o OBD */
  } finally {
    startInFlight = false;
  }
}

export async function updateObdLiveActivity(state: ObdLiveActivityState) {
  if (!available() || !activityId) return;
  try {
    await plugin.update({ activityId, ...state });
  } catch { /* ignora */ }
}

export async function endObdLiveActivity() {
  if (!available()) return;
  const id = activityId;
  activityId = null;
  if (!id) {
    try { await plugin.end({ dismissImmediately: true }); } catch { /* */ }
    return;
  }
  try { await plugin.end({ activityId: id, dismissImmediately: true }); } catch { /* */ }
}

export function hasActiveObdLiveActivity(): boolean {
  return activityId !== null;
}