/**
 * Localização — pede permissão nativa via @capacitor/geolocation no app,
 * e usa navigator.geolocation no navegador como fallback.
 *
 * No app nativo (Android/iOS), o sistema operacional mostra o diálogo de
 * permissão real do dispositivo. No web, usa o prompt do navegador.
 */
import { isNative } from "./platform";

export interface Coords {
  latitude: number;
  longitude: number;
  accuracy?: number;
  speed?: number | null;
}

export type NativeLocationWatchId = string | number;

export async function requestLocationPermission(): Promise<boolean> {
  if (!isNative()) {
    // No web a permissão é solicitada implicitamente ao chamar getCurrentPosition.
    return true;
  }
  try {
    const { Geolocation } = await import("@capacitor/geolocation");
    const perm = await Geolocation.checkPermissions();
    if (perm.location === "granted") return true;
    const req = await Geolocation.requestPermissions({ permissions: ["location"] });
    if (req.location === "granted") return true;
    // Recusou: reapresenta o pedido no máximo 1x por dia quando o usuário
    // voltar a usar um recurso que depende da posição.
    const { nudgeLocationPermission } = await import("@/lib/permission-nudge");
    return await nudgeLocationPermission();
  } catch (err) {
    console.warn("[location] requestPermission failed", err);
    return false;
  }
}

export async function getCurrentLocation(): Promise<Coords | null> {
  if (isNative()) {
    try {
      const { Geolocation } = await import("@capacitor/geolocation");
      const granted = await requestLocationPermission();
      if (!granted) return null;
      // iOS: o `timeout` do plugin não é honrado — se o CoreLocation não
      // responder (ex.: primeiro pedido + dialog dispensado, GPS frio, WebView
      // remoto em navegação), a promise fica pendente para sempre e trava a
      // UI. Aplicamos um hard-timeout com Promise.race.
      const pos = await Promise.race([
        Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 12000)),
      ]);
      if (!pos) {
        // Fallback rápido sem alta precisão — costuma responder em <1s.
        try {
          const coarse = await Promise.race([
            Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 6000 }),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 7000)),
          ]);
          if (!coarse) return null;
          return {
            latitude: coarse.coords.latitude,
            longitude: coarse.coords.longitude,
            accuracy: coarse.coords.accuracy,
            speed: coarse.coords.speed,
          };
        } catch {
          return null;
        }
      }
      return {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        speed: pos.coords.speed,
      };
    } catch (err) {
      console.warn("[location] native getCurrentPosition failed", err);
      return null;
    }
  }

  // Web fallback
  if (typeof navigator === "undefined" || !navigator.geolocation) return null;
  return new Promise<Coords | null>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          speed: pos.coords.speed,
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}

export async function watchCurrentLocation(
  onPosition: (coords: Coords) => void,
  onError?: (message: string) => void,
): Promise<NativeLocationWatchId | null> {
  if (isNative()) {
    try {
      const { Geolocation } = await import("@capacitor/geolocation");
      const granted = await requestLocationPermission();
      if (!granted) {
        onError?.(
          "Permissão de localização negada. Habilite a localização nas configurações do celular.",
        );
        return null;
      }
      return await Geolocation.watchPosition(
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
        (position, err) => {
          if (err || !position) {
            onError?.(err?.message ?? "Não foi possível acompanhar sua localização em tempo real.");
            return;
          }
          onPosition({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            speed: position.coords.speed,
          });
        },
      );
    } catch (err) {
      console.warn("[location] native watchPosition failed", err);
      onError?.("Erro ao iniciar localização em tempo real.");
      return null;
    }
  }

  if (typeof navigator === "undefined" || !navigator.geolocation) {
    onError?.("Seu navegador não suporta localização em tempo real.");
    return null;
  }

  return navigator.geolocation.watchPosition(
    (pos) =>
      onPosition({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        speed: pos.coords.speed,
      }),
    (err) => {
      onError?.(
        err.code === 1
          ? "Permissão de localização negada. Habilite o GPS nas configurações do celular."
          : "Sinal de GPS insuficiente. Tente em área aberta, longe de prédios.",
      );
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
  );
}

export async function clearLocationWatch(id: NativeLocationWatchId | null): Promise<void> {
  if (id == null) return;
  if (isNative()) {
    try {
      const { Geolocation } = await import("@capacitor/geolocation");
      await Geolocation.clearWatch({ id: String(id) });
      return;
    } catch (err) {
      console.warn("[location] native clearWatch failed", err);
    }
  }
  if (typeof navigator !== "undefined" && navigator.geolocation && typeof id === "number") {
    navigator.geolocation.clearWatch(id);
  }
}
