// Tema único da OBD2: "Vidro fosco" (iOS 26 / Vision Pro).
// Estética glassmorphism: fundo escuro profundo, cards translúcidos com
// blur pesado, bordas brancas suaves, tipografia Inter, acento azul iOS.
//
// O switcher de temas foi removido — esta é a linguagem definitiva.

export type ObdThemeId = "glass";

export type ObdThemeDef = {
  id: ObdThemeId;
  name: string;
  description: string;
  preview: { bg: string; fg: string; accent: string };
  vars: Record<string, string>;
};

const GLASS: ObdThemeDef = {
  id: "glass",
  name: "Vidro fosco",
  description: "iOS 26 / Vision Pro · glass, blur, azul suave",
  preview: { bg: "#0a0e1a", fg: "#ffffff", accent: "#0A84FF" },
  vars: {
    // Fundo: navy bem escuro com um leve brilho azulado
    "--obd-bg": "#0a0e1a",
    "--obd-bg-overlay":
      "radial-gradient(120% 80% at 50% -10%, rgba(10,132,255,0.18), transparent 60%), radial-gradient(80% 60% at 100% 100%, rgba(48,209,88,0.10), transparent 60%)",

    // Superfícies translúcidas com blur
    "--obd-surface": "rgba(255,255,255,0.06)",
    "--obd-surface-2": "rgba(255,255,255,0.10)",
    "--obd-surface-strong": "rgba(255,255,255,0.14)",
    "--obd-blur": "blur(28px) saturate(160%)",

    // Bordas brancas suaves
    "--obd-border": "rgba(255,255,255,0.10)",
    "--obd-border-strong": "rgba(255,255,255,0.18)",

    // Texto
    "--obd-fg": "#ffffff",
    "--obd-fg-muted": "rgba(235,235,245,0.70)",
    "--obd-fg-dim": "rgba(235,235,245,0.42)",

    // Acentos (paleta system iOS)
    "--obd-accent": "#0A84FF",
    "--obd-accent-2": "#64D2FF",
    "--obd-good": "#30D158",
    "--obd-warn": "#FF9F0A",
    "--obd-bad": "#FF453A",
    "--obd-info": "#64D2FF",

    // Tipografia: Inter para tudo, mono apenas para números técnicos
    "--obd-font": "'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif",
    "--obd-font-serif": "'Inter', -apple-system, system-ui, sans-serif",
    "--obd-font-mono": "'SF Mono', ui-monospace, 'JetBrains Mono', Menlo, monospace",

    "--obd-radius": "20px",
    "--obd-radius-sm": "12px",
  },
};

export const OBD_THEMES: ObdThemeDef[] = [GLASS];

export const DEFAULT_THEME: ObdThemeId = "glass";

export function getTheme(_id?: string | null): ObdThemeDef {
  return GLASS;
}
