/**
 * Aviso de nova versão do app. Ouve o evento "volticar:app-update" disparado
 * por checkAppUpdate() (abertura e retomada do app). Se a versão instalada
 * estiver abaixo da mínima definida no painel, o aviso é bloqueante.
 */
import { useEffect, useState } from "react";
import { ArrowUpCircle, X } from "lucide-react";
import type { AppUpdateState } from "@/lib/app-update";

export function AppUpdateBanner() {
  const [state, setState] = useState<AppUpdateState | null>(null);

  useEffect(() => {
    const onUpdate = (e: Event) => {
      setState((e as CustomEvent<AppUpdateState>).detail ?? null);
    };
    window.addEventListener("volticar:app-update", onUpdate as EventListener);
    return () => window.removeEventListener("volticar:app-update", onUpdate as EventListener);
  }, []);

  if (!state) return null;

  return (
    <div
      className={
        state.required
          ? "fixed inset-0 z-[1200] flex items-center justify-center bg-background/95 backdrop-blur-sm p-6"
          : "fixed bottom-24 left-4 right-4 z-[950] md:left-auto md:right-4 md:max-w-sm"
      }
    >
      <div className="w-full rounded-xl border border-primary/40 bg-card shadow-2xl p-4">
        <div className="flex items-start gap-3">
          <ArrowUpCircle className="h-6 w-6 text-primary shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold">
              {state.required ? "Atualização obrigatória" : "Nova versão disponível"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Você está na versão {state.current}. A versão {state.latest} traz correções e
              melhorias na VoltiCar.
            </p>
          </div>
          {!state.required && (
            <button
              onClick={() => setState(null)}
              aria-label="Fechar"
              className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <a
          href={state.storeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 block rounded-md bg-primary px-3 py-2 text-center text-sm font-semibold text-primary-foreground"
        >
          Atualizar agora
        </a>
      </div>
    </div>
  );
}
