// Toggle simples claro/escuro para o OBD Pro. Alterna entre dois temas
// pré-definidos (claro: tesla, escuro: carbon) preservando todos os dados.
import { Moon, Sun } from "lucide-react";
import { useObdTheme } from "./obd-theme-provider";

const LIGHT_DEFAULT = "tesla";
const DARK_DEFAULT = "carbon";

export function ObdModeToggle({ className }: { className?: string }) {
  const { theme, setThemeId } = useObdTheme();
  const isDark = ["cockpit", "cyber", "carbon"].includes(theme.id);
  return (
    <button
      type="button"
      onClick={() => setThemeId(isDark ? (LIGHT_DEFAULT as never) : (DARK_DEFAULT as never))}
      aria-label={isDark ? "Modo claro" : "Modo escuro"}
      title={isDark ? "Modo claro" : "Modo escuro"}
      className={
        className ??
        "w-9 h-9 rounded-full flex items-center justify-center hover:bg-zinc-100"
      }
      style={{ color: "var(--obd-fg-muted)" }}
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}

export function isObdDark(themeId: string) {
  return ["cockpit", "cyber", "carbon"].includes(themeId);
}
