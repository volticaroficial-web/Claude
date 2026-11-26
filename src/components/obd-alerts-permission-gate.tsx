/**
 * Aba de Alertas — banner opcional sugerindo ativar notificações, mas
 * SEM bloquear o uso. Regras/histórico continuam acessíveis mesmo sem
 * permissão concedida (o usuário verá os alertas dentro do app).
 */
import { useEffect, useState, useCallback, type ReactNode } from "react";
import { Bell, ChevronRight, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isNative } from "@/lib/native/platform";

type Perm = "granted" | "denied" | "prompt" | "prompt-with-rationale" | "unsupported" | "checking";
const DISMISS_KEY = "volticar-obd-alerts-notif-dismissed";

async function readPermission(): Promise<Perm> {
  try {
    if (isNative()) {
      const { PushNotifications } = await import("@capacitor/push-notifications");
      const cur = await PushNotifications.checkPermissions();
      return cur.receive as Perm;
    }
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    const p = window.Notification.permission;
    if (p === "default") return "prompt";
    return p as Perm;
  } catch {
    return "unsupported";
  }
}

async function requestPermission(): Promise<Perm> {
  try {
    if (isNative()) {
      const { requestNativePushPermission } = await import("@/lib/native/push");
      await requestNativePushPermission();
      return await readPermission();
    }
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    const r = await window.Notification.requestPermission();
    return r === "default" ? "prompt" : (r as Perm);
  } catch {
    return "denied";
  }
}

export function ObdAlertsPermissionGate({ children }: { children: ReactNode }) {
  const [perm, setPerm] = useState<Perm>("checking");
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  });

  const check = useCallback(async () => { setPerm(await readPermission()); }, []);

  useEffect(() => {
    void check();
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [check]);

  const onEnable = async () => {
    setBusy(true);
    try { setPerm(await requestPermission()); }
    finally { setBusy(false); }
  };

  const onDismiss = () => {
    setDismissed(true);
    try { window.localStorage.setItem(DISMISS_KEY, "1"); } catch { /* ignore */ }
  };

  const showBanner = perm !== "granted" && perm !== "unsupported" && perm !== "checking" && !dismissed;

  return (
    <>
      {showBanner && (
        <div
          className="rounded-2xl p-3 mb-3 flex items-start gap-3"
          style={{
            background: "color-mix(in oklab, var(--obd-surface) 96%, transparent)",
            border: "1px solid rgba(34,197,94,.35)",
          }}
        >
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: "rgba(34,197,94,.14)", border: "1px solid #22c55e60" }}
          >
            <Bell className="w-4 h-4" style={{ color: "#22c55e" }} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-black leading-snug" style={{ color: "var(--obd-fg)" }}>
              Ative notificações para receber alertas em segundo plano
            </p>
            <p className="text-[11px] leading-snug mt-0.5" style={{ color: "var(--obd-fg-muted)" }}>
              Opcional. Os alertas continuam funcionando dentro do app mesmo sem permissão.
            </p>
            <div className="flex items-center gap-2 mt-2">
              <Button size="sm" onClick={onEnable} disabled={busy} className="h-8 text-[11px]">
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : (<>Ativar <ChevronRight className="w-3.5 h-3.5 ml-0.5" /></>)}
              </Button>
              <button
                type="button"
                onClick={onDismiss}
                className="text-[11px] font-semibold px-2 py-1"
                style={{ color: "var(--obd-fg-muted)" }}
              >
                Agora não
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dispensar"
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: "rgba(255,255,255,.04)", color: "var(--obd-fg-muted)" }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {children}
    </>
  );
}