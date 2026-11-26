/**
 * Push notifications nativas (Android via FCM, iOS via APNs).
 *
 * Fluxo único e observável:
 *   1. checa/solicita permissão
 *   2. obtém token nativo (FCM no Android via plugin custom; APNs no iOS via Capacitor)
 *   3. salva no backend quando houver sessão logada
 *   4. registra cada etapa em push_register_attempts pra diagnóstico
 *
 * Regras importantes:
 *   - Nunca lança exceção para fora (não pode fechar o app).
 *   - Se token chegar antes do login, guarda em memória e salva quando logar.
 *   - Em web/SSR vira no-op.
 */
import { registerPlugin } from "@capacitor/core";
import { isAndroid, isIOS, isNative, platform } from "./platform";
import { supabase } from "@/integrations/supabase/client";
import {
  logPushAttempt,
  saveAnonymousPushToken,
  saveNativePushToken,
} from "@/lib/push-registration.functions";
import { getDeviceMeta } from "./device-info";

type PushPermission = "prompt" | "prompt-with-rationale" | "granted" | "denied";
type NativeFirebaseReadyResult = { ready: boolean; token?: string; reason?: string };

const NativeFirebaseReady = registerPlugin<{
  isReady: () => Promise<NativeFirebaseReadyResult>;
  getToken: () => Promise<NativeFirebaseReadyResult>;
}>("NativeFirebaseReady");

// estado interno
let listenersReady = false;
let inFlight = false;
let pendingToken: string | null = null;
let lastSavedToken: string | null = null;
// true quando o último salvamento foi anônimo (sem conta). Serve para
// re-salvar o mesmo token vinculado à conta assim que o usuário loga.
let lastSaveWasAnonymous = false;
let foregroundListenerReady = false;
// Token APNs cru entregue pelo Capacitor no iOS. Guardado para o fallback
// de envio direto pela Apple quando a ponte Firebase não existe no app.
let lastApnsToken: string | null = null;

function safeUA(): string | null {
  return typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 480) : null;
}

async function logAttempt(input: {
  step: "permission" | "token" | "save" | "verify";
  status: "ok" | "fail" | "skipped";
  permission?: PushPermission | null;
  reason?: string | null;
  token?: string | null;
}): Promise<void> {
  try {
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session) return; // só consegue logar se autenticado (RLS exige user_id)
    await logPushAttempt({
      data: {
        platform: (platform() as "ios" | "android" | "web") ?? null,
        provider: platform() === "ios" ? "apns" : platform() === "android" ? "fcm" : "web",
        permission: input.permission ?? null,
        step: input.step,
        status: input.status,
        reason: input.reason ? input.reason.slice(0, 480) : null,
        token_prefix: input.token ? input.token.slice(0, 12) : null,
        user_agent: safeUA(),
      },
    });
  } catch (e) {
    console.warn("[push] log attempt failed", e);
  }
}

async function getPermission(request: boolean): Promise<PushPermission | null> {
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const cur = await PushNotifications.checkPermissions();
    let status = cur.receive as PushPermission;
    if (request && (status === "prompt" || status === "prompt-with-rationale")) {
      const req = await PushNotifications.requestPermissions();
      status = req.receive as PushPermission;
    }
    return status;
  } catch (e) {
    console.warn("[push] checkPermissions falhou", e);
    return null;
  }
}

async function setupListeners(): Promise<void> {
  if (listenersReady) return;
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");

    // No Android o evento já entrega FCM. No iOS ele entrega APNs cru, que não
    // pode ser enviado ao endpoint FCM HTTP v1; nesse caso buscamos o token FCM
    // no plugin Firebase após a APNs concluir o registro.
    await PushNotifications.addListener("registration", async (t) => {
      if (isIOS()) {
        lastApnsToken = t.value;
        // Salva IMEDIATAMENTE o token APNs cru: o envio direto pela Apple
        // (.p8) já está configurado e não depende da ponte Firebase.
        const savedApns = await trySaveToken(t.value);
        await logAttempt({
          step: "token",
          status: savedApns ? "ok" : "fail",
          token: t.value,
          reason: savedApns
            ? "token APNs salvo para envio direto pela Apple"
            : "APNs registrou, mas o token não pôde ser salvo (sem sessão?)",
        });
        // Em segundo plano, se a ponte Firebase existir neste build, troca
        // para o token FCM (algumas tentativas curtas).
        for (let attempt = 0; attempt < 5; attempt++) {
          const fcmToken = await fetchTokenViaCustomPlugin();
          if (fcmToken) {
            await trySaveToken(fcmToken);
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
        return;
      }
      pendingToken = t.value;
      await trySaveToken(t.value);
    });

    await PushNotifications.addListener("registrationError", async (err) => {
      console.error("[push] registrationError", err);
      await logAttempt({
        step: "token",
        status: "fail",
        reason: `registrationError: ${JSON.stringify(err)}`,
      });
    });

    await PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
      const link = (action.notification.data as { link?: string })?.link;
      if (link && typeof window !== "undefined") window.location.href = link;
    });

    if (!foregroundListenerReady) {
      await PushNotifications.addListener("pushNotificationReceived", (notification) => {
        if (typeof window === "undefined") return;
        window.dispatchEvent(
          new CustomEvent("volticar:native-push", {
            detail: {
              id: String(notification.id ?? notification.data?.notification_id ?? Date.now()),
              title: notification.title ?? "VoltiCar",
              body: notification.body ?? null,
              link: (notification.data as { link?: string } | undefined)?.link ?? null,
              type: (notification.data as { kind?: string } | undefined)?.kind ?? "push",
            },
          }),
        );
      });
      foregroundListenerReady = true;
    }

    listenersReady = true;
  } catch (e) {
    console.warn("[push] listeners indisponíveis", e);
  }
}

async function createAndroidChannel(): Promise<void> {
  if (!isAndroid()) return;
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    await PushNotifications.createChannel({
      id: "default",
      name: "Notificações VoltiCar",
      description: "Alertas de mensagens, orçamentos e atividades na VoltiCar",
      importance: 5,
      visibility: 1,
      sound: "default",
      vibration: true,
    });
  } catch (e) {
    console.warn("[push] canal Android indisponível", e);
  }
}

async function trySaveToken(token: string): Promise<boolean> {
  if (!token) return false;
  // dedupe — não regrava token igual ao último salvo na mesma sessão
  const { data: sess } = await supabase.auth.getSession();
  if (token === lastSavedToken && !(lastSaveWasAnonymous && sess.session)) return true;

  const plat = platform() as "ios" | "android" | "web";
  // iOS também usa FCM (Firebase faz a ponte com a APNs). Quando o token vem
  // do plugin nativo Firebase, gravamos como `fcm`; se for token APNs cru
  // (fallback), gravamos como `apns`.
  const looksLikeApns = plat === "ios" && /^[0-9a-f]{64}$/i.test(token);
  const provider = plat === "web" ? "web" : looksLikeApns ? "apns" : "fcm";

  // Sem login: o aparelho é registrado como anônimo (device_id) e já passa a
  // receber os avisos gerais enviados pela Central de Push.
  if (!sess.session) {
    try {
      const meta = await getDeviceMeta();
      if (!meta.device_id) {
        pendingToken = token;
        return false;
      }
      await saveAnonymousPushToken({
        data: {
          endpoint: token,
          platform: plat,
          provider,
          user_agent: safeUA(),
          device_id: meta.device_id,
          app_version: meta.app_version,
          app_build: meta.app_build,
          device_model: meta.device_model,
          os_version: meta.os_version,
        },
      });
      lastSavedToken = token;
      lastSaveWasAnonymous = true;
      pendingToken = token; // re-salva vinculado à conta assim que logar
      return true;
    } catch (e) {
      console.warn("[push] registro anônimo falhou", e);
      pendingToken = token;
      return false;
    }
  }

  try {
    const meta = await getDeviceMeta();
    await saveNativePushToken({
      data: {
        endpoint: token,
        platform: plat,
        provider,
        user_agent: safeUA(),
        device_id: meta.device_id,
        app_version: meta.app_version,
        app_build: meta.app_build,
        device_model: meta.device_model,
        os_version: meta.os_version,
      },
    });
    lastSavedToken = token;
    lastSaveWasAnonymous = false;
    pendingToken = null;
    await logAttempt({
      step: "verify",
      status: "ok",
      permission: "granted",
      token,
      reason: "device registered",
    });
    return true;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[push] saveNativePushToken falhou", msg);
    await logAttempt({ step: "save", status: "fail", reason: msg, token });
    return false;
  }
}

export async function requestNativePushPermission(): Promise<void> {
  if (!isNative()) return;
  const perm = await getPermission(true);
  await logAttempt({
    step: "permission",
    status: perm === "granted" ? "ok" : "fail",
    permission: perm,
    reason: perm === "granted" ? null : `permission=${perm}`,
  });
  if (perm === "granted") await registerNativePush();
}

export async function ensureMandatoryNativePushPermission(): Promise<boolean> {
  if (!isNative()) return true;
  const perm = await getPermission(true);
  if (perm === "granted") return true;
  await logAttempt({
    step: "permission",
    status: "fail",
    permission: perm,
    reason: "permission required to login",
  });
  throw new Error(
    "A permissão de notificações é obrigatória para usar o app. Ative em Configurações do aparelho > Apps > VoltiCar > Notificações.",
  );
}

async function fetchTokenViaCustomPlugin(): Promise<string | null> {
  try {
    const r = await NativeFirebaseReady.getToken();
    if (!r.ready || !r.token) {
      await logAttempt({
        step: "token",
        status: "skipped",
        reason: `custom plugin sem token (${r.reason ?? "desconhecido"}); caindo para fluxo padrão`,
      });
      return null;
    }
    await logAttempt({ step: "token", status: "ok", token: r.token, reason: "via custom plugin" });
    return r.token;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await logAttempt({
      step: "token",
      status: "skipped",
      reason: `custom plugin indisponível (${msg}); caindo para fluxo padrão`,
    });
    return null;
  }
}

/**
 * Ponto de entrada principal. Chamado:
 *   - depois do login (use-auth)
 *   - quando a sessão é restaurada ao abrir o app
 *   - pela tela de diagnóstico (debug-push)
 */
export async function registerNativePush(_userId?: string | null): Promise<boolean> {
  if (!isNative()) return false;
  if (inFlight) return false;
  inFlight = true;

  try {
    const perm = await getPermission(false);
    if (perm !== "granted") {
      await logAttempt({
        step: "permission",
        status: "skipped",
        permission: perm,
        reason: "not granted yet",
      });
      return false;
    }

    await setupListeners();
    await createAndroidChannel();

    // Se já temos um token pendente em memória (chegou antes do login), tenta salvar.
    if (pendingToken) {
      const ok = await trySaveToken(pendingToken);
      if (ok) return true;
    }

    if (isAndroid()) {
      // 1) Tenta plugin custom (caso o APK o exponha corretamente).
      const customToken = await fetchTokenViaCustomPlugin();
      if (customToken) {
        return await trySaveToken(customToken);
      }
      // 2) Antes de chamar PushNotifications.register() (que pode lançar
      //    exceção NATIVA não-capturável quando o FirebaseApp não está
      //    inicializado), tenta confirmar via plugin custom que o Firebase
      //    está OK. Se o plugin não estiver presente no APK (versão antiga),
      //    fazemos fallback otimista para register() em try/catch — assim o
      //    push funciona em APKs que têm google-services.json mesmo sem o
      //    plugin custom de verificação.
      try {
        const ready = await NativeFirebaseReady.isReady();
        if (!ready?.ready) {
          await logAttempt({
            step: "token",
            status: "fail",
            reason: `firebase nativo não inicializado (${ready?.reason ?? "desconhecido"}). Gere um novo APK com google-services.json válido — não chamarei PushNotifications.register() pois fecharia o app.`,
          });
          return false;
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        // Plugin não implementado neste APK → seguimos com fallback otimista.
        const notImplemented = /not implemented/i.test(msg) || /UNIMPLEMENTED/i.test(msg);
        if (!notImplemented) {
          await logAttempt({
            step: "token",
            status: "fail",
            reason: `NativeFirebaseReady.isReady erro inesperado (${msg}). Abortando.`,
          });
          return false;
        }
        await logAttempt({
          step: "token",
          status: "skipped",
          reason: `NativeFirebaseReady ausente no APK (${msg}). Fallback: chamando PushNotifications.register() direto.`,
        });
      }

      try {
        const { PushNotifications } = await import("@capacitor/push-notifications");
        await PushNotifications.register();
        await logAttempt({
          step: "token",
          status: "ok",
          reason: "android PushNotifications.register() chamado; aguardando listener",
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await logAttempt({ step: "token", status: "fail", reason: `android register: ${msg}` });
      }
      return false; // confirmação acontecerá no listener `registration`
    }

    if (isIOS()) {
      // Registra na APNs. O token chega de forma assíncrona no listener
      // `registration`, que o salva imediatamente para envio direto pela Apple.
      // Não bloqueie o app aguardando FCM: APNs é o caminho primário no iOS.
      try {
        const { PushNotifications } = await import("@capacitor/push-notifications");
        await PushNotifications.register();
        await logAttempt({ step: "token", status: "ok", reason: "ios register() called" });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await logAttempt({ step: "token", status: "fail", reason: `ios register: ${msg}` });
        return false;
      }
      if (lastApnsToken) {
        return await trySaveToken(lastApnsToken);
      }
      // O sucesso definitivo será registrado pelo listener quando a APNs
      // devolver o token; retornar agora evita espera artificial de 30s.
      return false;
    }

    return false;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[push] erro inesperado (capturado)", msg);
    await logAttempt({ step: "verify", status: "fail", reason: msg });
    return false;
  } finally {
    inFlight = false;
  }
}

/**
 * Reforça o registro do aparelho. Chamado quando o app volta do segundo plano
 * e após o login: a Apple/Google podem rotacionar o token (comum em aparelhos
 * mais antigos após atualização do sistema) e sem isso o backend continuaria
 * enviando para um token morto.
 */
export async function refreshNativePushRegistration(): Promise<boolean> {
  if (!isNative()) return false;
  lastSavedToken = null; // força regravação (atualiza device_id/versão/último uso)
  return registerNativePush();
}
