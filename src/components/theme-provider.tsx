import { createContext, useContext, useState, useEffect } from "react";

type Theme = "light" | "dark";

const ThemeContext = createContext<{ theme: Theme; toggle: () => void; setTheme: (t: Theme) => void }>({
  theme: "light",
  toggle: () => {},
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [garageTheme, setGarageTheme] = useState<Theme>(() => {
    try {
      return (localStorage.getItem("voltcar-garage-theme") as Theme) || "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("voltcar-garage-theme", garageTheme);
    } catch {}
  }, [garageTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme: garageTheme,
        toggle: () => setGarageTheme((t) => (t === "light" ? "dark" : "light")),
        setTheme: setGarageTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function GarageThemeWrapper({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <div className={theme === "dark" ? "dark" : ""}>
      {children}
    </div>
  );
}
