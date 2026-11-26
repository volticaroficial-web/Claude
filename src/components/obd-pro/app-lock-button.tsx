import { useEffect, useState } from "react";
import { Lock, LockOpen, X } from "lucide-react";
import { toast } from "sonner";
import { clearLockedPath, getLockedPath, isPathLocked, setLockedPath } from "@/lib/app-lock";

/**
 * Botão de trava: marca a rota atual como tela inicial do app.
 * Renderizado no header da página OBD.
 */
export function AppLockButton({ path, label }: { path: string; label?: string }) {
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const sync = () => setLocked(isPathLocked(path));
    sync();
    window.addEventListener("app-lock-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("app-lock-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, [path]);

  function toggle() {
    if (locked) {
      clearLockedPath();
      toast.success("Modo App desativado", {
        description: "O app voltará a abrir na tela inicial normal.",
      });
    } else {
      setLockedPath(path);
      toast.success("Modo App ativado", {
        description: label
          ? `Ao abrir o app, irá direto para "${label}".`
          : "Ao abrir o app, irá direto para esta tela.",
      });
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={locked ? "Desativar Modo App" : "Ativar Modo App"}
      title={locked ? "Modo App ativo — clique para desativar" : "Travar esta tela como inicial do app"}
      className="relative w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition"
      style={
        locked
          ? {
              background: "rgba(34,197,94,.18)",
              border: "1px solid #22c55e",
              color: "#22c55e",
              boxShadow: "0 0 16px -4px rgba(34,197,94,.85)",
            }
          : {
              background: "color-mix(in oklab, var(--obd-surface) 80%, transparent)",
              border: "1px solid var(--obd-border)",
              color: "var(--obd-fg)",
            }
      }
    >
      {locked ? <Lock className="w-5 h-5" /> : <LockOpen className="w-5 h-5" />}
    </button>
  );
}

/**
 * Banner fino no topo informando que o Modo App está ativo nessa tela.
 */
export function AppLockBanner({ path }: { path: string }) {
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const sync = () => setLocked(isPathLocked(path));
    sync();
    window.addEventListener("app-lock-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("app-lock-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, [path]);

  if (!locked) return null;

  return (
    <div
      className="flex items-center justify-between gap-2 px-4 py-1.5 text-[11px] font-medium"
      style={{
        background: "rgba(34,197,94,.10)",
        borderBottom: "1px solid rgba(34,197,94,.30)",
        color: "#22c55e",
      }}
    >
      <span className="flex items-center gap-1.5 truncate">
        <Lock className="w-3 h-3 shrink-0" />
        Modo App ativo · esta tela abre direto ao iniciar
      </span>
      <button
        type="button"
        onClick={() => {
          clearLockedPath();
          toast.success("Modo App desativado");
        }}
        className="flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-white/10 transition shrink-0"
      >
        <X className="w-3 h-3" />
        Destravar
      </button>
    </div>
  );
}
