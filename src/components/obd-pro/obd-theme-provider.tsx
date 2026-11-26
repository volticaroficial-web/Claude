// Provedor de tema OBD com escopo local.
// Aplica variáveis CSS (--obd-*) num wrapper, sem afetar o restante do app.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode, type CSSProperties } from "react";
import { getTheme, type ObdThemeDef, type ObdThemeId, DEFAULT_THEME } from "@/lib/obd-themes";

type Ctx = {
  theme: ObdThemeDef;
  setThemeId: (id: ObdThemeId) => void;
};

const ThemeCtx = createContext<Ctx | null>(null);

const LS_KEY = "obd-active-theme";

export function ObdThemeProvider({
  vehicleId,
  initialId,
  children,
}: {
  vehicleId: number | null;
  initialId?: ObdThemeId | null;
  children: ReactNode;
}) {
  const [themeId, setThemeIdState] = useState<ObdThemeId>(() => {
    if (initialId) return initialId;
    if (typeof window !== "undefined") {
      const v = localStorage.getItem(`${LS_KEY}:${vehicleId ?? "default"}`);
      if (v) return v as ObdThemeId;
    }
    return DEFAULT_THEME;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(`${LS_KEY}:${vehicleId ?? "default"}`, themeId);
  }, [themeId, vehicleId]);

  const theme = useMemo(() => getTheme(themeId), [themeId]);
  const style = theme.vars as CSSProperties;

  return (
    <ThemeCtx.Provider value={{ theme, setThemeId: setThemeIdState }}>
      <div
        data-obd-theme={theme.id}
        className="obd-theme-scope"
        style={{
          ...style,
          background: "var(--obd-bg)",
          color: "var(--obd-fg)",
          fontFamily: "var(--obd-font)",
          minHeight: "100vh",
        }}
      >
        {children}
      </div>
    </ThemeCtx.Provider>
  );
}

export function useObdTheme() {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error("useObdTheme deve estar dentro de ObdThemeProvider");
  return ctx;
}
