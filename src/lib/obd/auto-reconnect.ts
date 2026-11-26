// Persistência do último dongle OBD conectado com sucesso, para permitir
// reconexão automática silenciosa nas próximas aberturas do app.
//
// Regras:
// - Só salvamos após conexão bem-sucedida real (init OK, discovery rodou).
// - Apenas modos nativos (native-ble / native-spp) suportam reconexão
//   automática — no web (BLE / Serial) o navegador exige gesto do usuário
//   a cada sessão, não há como automatizar.
// - Nada de dados fake: se o dispositivo não estiver por perto/ligado, a
//   tentativa falha silenciosamente e o usuário conecta manualmente.

const KEY = "volticar-obd-last-device";

export type LastObdDevice =
  | { mode: "native-ble"; deviceId: string; deviceName?: string; savedAt: number }
  | { mode: "native-spp"; address: string; deviceName?: string; savedAt: number };

type LastObdDeviceInput =
  | { mode: "native-ble"; deviceId: string; deviceName?: string }
  | { mode: "native-spp"; address: string; deviceName?: string };

export function saveLastObdDevice(dev: LastObdDeviceInput) {
  if (typeof window === "undefined") return;
  try {
    const payload: LastObdDevice = { ...dev, savedAt: Date.now() } as LastObdDevice;
    window.localStorage.setItem(KEY, JSON.stringify(payload));
  } catch { /* ignore */ }
}

export function getLastObdDevice(): LastObdDevice | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastObdDevice;
    if (!parsed || !("mode" in parsed)) return null;
    return parsed;
  } catch { return null; }
}

export function clearLastObdDevice() {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}