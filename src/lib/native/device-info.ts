/**
 * Informações do aparelho usadas no cadastro de push e no controle de versão.
 *
 * - device_id: identificador estável do aparelho (Capacitor Device.getId()).
 *   Permite manter UMA linha por aparelho em push_subscriptions, removendo
 *   tokens antigos quando a Apple/Google rotaciona o token.
 * - app_version / build: versão nativa instalada (para avisar atualização).
 * - device_model / os_version: diagnóstico (ex.: iPhone 12 vs 13 Pro Max).
 *
 * No navegador tudo vira null (exceto um device_id local persistido), sem erro.
 */
import { isNative } from "./platform";

export type DeviceMeta = {
  device_id: string | null;
  app_version: string | null;
  app_build: string | null;
  device_model: string | null;
  os_version: string | null;
};

const WEB_ID_KEY = "volticar:device-id";
let cached: DeviceMeta | null = null;

function webDeviceId(): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    let id = localStorage.getItem(WEB_ID_KEY);
    if (!id) {
      id = `web-${crypto.randomUUID()}`;
      localStorage.setItem(WEB_ID_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

export async function getDeviceMeta(): Promise<DeviceMeta> {
  if (cached) return cached;
  const meta: DeviceMeta = {
    device_id: webDeviceId(),
    app_version: null,
    app_build: null,
    device_model: null,
    os_version: null,
  };

  if (isNative()) {
    try {
      const { Device } = await import("@capacitor/device");
      const [id, info] = await Promise.all([Device.getId(), Device.getInfo()]);
      meta.device_id = id.identifier ?? meta.device_id;
      meta.device_model = [info.manufacturer, info.model].filter(Boolean).join(" ").slice(0, 80);
      meta.os_version = `${info.operatingSystem} ${info.osVersion}`.slice(0, 40);
    } catch (e) {
      console.warn("[device] Device plugin indisponível", e);
    }
    try {
      const { App } = await import("@capacitor/app");
      const info = await App.getInfo();
      meta.app_version = info.version ?? null;
      meta.app_build = info.build ?? null;
    } catch (e) {
      console.warn("[device] App.getInfo indisponível", e);
    }
  }

  cached = meta;
  return meta;
}

/** Compara versões no formato "1.2.3". Retorna -1, 0 ou 1. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}
