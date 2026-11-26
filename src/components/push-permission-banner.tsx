import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isIOS, isNative } from "@/lib/native/platform";
import { nudgePushPermission } from "@/lib/permission-nudge";

const DISMISS_KEY = "volticar:push-banner-dismissed";
const DISMISS_MS = 1000 * 60 * 60 * 24 * 7; // reaparece 7 dias depois

type State = "hidden" | "ask" | "blocked";

/**
 * Convite discreto para ligar os avisos. Aparece quando a permissão ainda
 * não foi concedida; se o aparelho já bloqueou, explica o caminho nos
 * Ajustes em vez de tentar reabrir um prompt que o sistema não mostra mais.
 */
export function PushPermissionBanner({ context = "generic" }: { context?: "generic" | "garage" | "messages" }) {
  const [state, setState] = useState<State>("hidden");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = localStorage.getItem(DISMISS_KEY);
        if (raw && Date.now() - Number(raw) < DISMISS_MS) return;

        if (isNative()) {
          const { PushNotifications } = await import("@capacitor/push-notifications");
          const cur = await PushNotifications.checkPermissions();
          if (!alive) return;
          if (cur.receive === "granted") return;
          setState(cur.receive === "denied" ? "blocked" : "ask");
          return;
        }
        if (typeof window === "undefined" || !("Notification" in window)) return;
        const perm = window.Notification.permission;
        if (!alive || perm === "granted") return;
        setState(perm === "denied" ? "blocked" : "ask");
      } catch {
        /* silencioso */
      }
    })();
    return () => { alive = false; };
  }, []);

  if (state === "hidden") return null;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
    setState("hidden");
  };

  const what =
    context === "messages"
      ? "avisos na hora em que alguém responder você"
      : context === "garage"
        ? "avisos de recall, revisão e respostas das oficinas"
        : "avisos de mensagens, recalls e novidades da VoltiCar";

  return (
    <div className="relative flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 mb-4">
      <div className="shrink-0 w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center">
        <Bell className="w-4 h-4 text-amber-600" />
      </div>
      <div className="flex-1 min-w-0 pr-6">
        <p className="text-sm font-semibold text-amber-900">Ligue os avisos da VoltiCar</p>
        <p className="text-xs text-amber-800 mt-0.5">
          {state === "ask"
            ? `Assim você recebe ${what}.`
            : isNative()
              ? `Os avisos estão bloqueados neste aparelho. Abra ${isIOS() ? "Ajustes > Notificações > VoltiCar" : "Configurações > Apps > VoltiCar > Notificações"} e ligue para receber ${what}.`
              : `Os avisos estão bloqueados neste navegador. Toque no cadeado ao lado do endereço e permita notificações para receber ${what}.`}
        </p>
        {state === "ask" && (
          <Button
            size="sm"
            className="mt-2.5 bg-amber-600 hover:bg-amber-700"
            onClick={async () => {
              const ok = await nudgePushPermission("generic", true);
              if (ok) setState("hidden");
            }}
          >
            Ativar avisos
          </Button>
        )}
      </div>
      <button className="absolute top-3 right-3 p-1 text-amber-700/70 hover:text-amber-900" onClick={dismiss} aria-label="Dispensar">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
