import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { checkObdAccess, logObdAccessEvent, type ObdAccessCheck } from "@/lib/obd/access.functions";

/**
 * Verificação de liberação do módulo OBD2 (beta fechado).
 * O e-mail é resolvido no servidor a partir da sessão — nunca do cliente.
 */
/**
 * Cache por sessão: a liberação é verificada UMA única vez por usuário
 * enquanto o app estiver aberto. Navegar entre as telas do OBD não dispara
 * nova verificação.
 */
let cacheUserId: string | null = null;
let cachePromise: Promise<ObdAccessCheck> | null = null;
let cacheValue: ObdAccessCheck | null = null;

function loadAccess(userId: string): Promise<ObdAccessCheck> {
  if (cacheUserId !== userId) {
    cacheUserId = userId;
    cacheValue = null;
    cachePromise = null;
  }
  if (cacheValue) return Promise.resolve(cacheValue);
  if (!cachePromise) {
    cachePromise = checkObdAccess()
      .then((res) => {
        cacheValue = res;
        return res;
      })
      .catch((err) => {
        cachePromise = null;
        throw err;
      });
  }
  return cachePromise;
}

export function useObdAccess() {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<ObdAccessCheck | null>(
    user && cacheUserId === String(user.id) ? cacheValue : null,
  );
  const [loading, setLoading] = useState(!(user && cacheUserId === String(user.id) && cacheValue));

  useEffect(() => {
    let alive = true;
    if (authLoading) return;
    if (!user) {
      cacheUserId = null;
      cacheValue = null;
      cachePromise = null;
      setState({
        allowed: false,
        reason: "anonymous",
        email: null,
        isAdmin: false,
        publicAccess: false,
      });
      setLoading(false);
      return;
    }
    if (cacheUserId === String(user.id) && cacheValue) {
      setState(cacheValue);
      setLoading(false);
      return;
    }
    setLoading(true);
    loadAccess(String(user.id))
      .then((res) => {
        if (alive) {
          setState(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (alive) {
          setState({
            allowed: false,
            reason: "not_listed",
            email: user.email ?? null,
            isAdmin: false,
            publicAccess: false,
          });
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [user, authLoading]);

  return { access: state, loading: loading || authLoading, allowed: Boolean(state?.allowed) };
}


/** Registra uso do OBD2 (telemetria de acesso) sem quebrar a UI em caso de falha. */
export function logObdUsage(payload: {
  eventType: string;
  route?: string | null;
  detail?: string | null;
  durationMs?: number | null;
}) {
  try {
    void logObdAccessEvent({
      data: {
        ...payload,
        platform: typeof navigator !== "undefined" ? navigator.platform || null : null,
        deviceModel: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 200) : null,
        appVersion: null,
      },
    }).catch(() => {});
  } catch {
    /* telemetria nunca bloqueia o app */
  }
}
