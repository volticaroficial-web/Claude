// Componentes base da linguagem visual "Vidro fosco" (iOS 26 / Vision Pro).
// Mantemos os nomes (`Newsroom*`) por compatibilidade com os consumidores,
// mas a estética é glassmorphism: cards translúcidos com blur, bordas brancas
// suaves, tipografia Inter, números limpos, acentos azul/verde iOS.
import type { ReactNode } from "react";

const SANS = "var(--obd-font)";
const MONO = "var(--obd-font-mono)";

/** Cabeçalho de seção: título limpo em sans + meta dim. Sem regra. */
export function NewsroomSection({
  kicker,
  meta,
  rule = false,
  children,
}: {
  kicker: string;
  meta?: ReactNode;
  rule?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3 px-1">
        <h3
          className="text-[12px] font-semibold"
          style={{
            fontFamily: SANS,
            letterSpacing: "0.02em",
            color: "var(--obd-fg)",
          }}
        >
          {kicker}
        </h3>
        {meta ? (
          <div
            className="text-[11px]"
            style={{ fontFamily: SANS, color: "var(--obd-fg-dim)" }}
          >
            {meta}
          </div>
        ) : null}
      </div>
      {rule ? (
        <div style={{ height: 1, background: "var(--obd-border)" }} />
      ) : null}
      {children}
    </section>
  );
}

/** Card de vidro: usado como container glassmorphism padrão. */
export function GlassCard({
  children,
  className = "",
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div
      className={`${className} ${padded ? "p-4" : ""}`}
      style={{
        background: "var(--obd-surface)",
        backdropFilter: "var(--obd-blur)",
        border: "1px solid var(--obd-border)",
        borderRadius: "var(--obd-radius)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
      }}
    >
      {children}
    </div>
  );
}

/** Headline: número grande sans + unidade pequena + label em cima. */
export function NewsroomHeadline({
  value,
  unit,
  label,
  trend,
  size = "lg",
}: {
  value: string | number;
  unit?: string;
  label: string;
  trend?: "up" | "down" | "flat";
  size?: "md" | "lg" | "xl";
}) {
  const fontSize = size === "xl" ? 64 : size === "lg" ? 48 : 32;
  const trendColor =
    trend === "up" ? "var(--obd-good)" : trend === "down" ? "var(--obd-bad)" : "var(--obd-fg-dim)";
  const trendChar = trend === "up" ? "↑" : trend === "down" ? "↓" : "·";
  return (
    <div className="space-y-1.5">
      <div
        className="text-[11px] flex items-center gap-1.5"
        style={{ fontFamily: SANS, color: "var(--obd-fg-muted)", fontWeight: 500 }}
      >
        {trend ? <span style={{ color: trendColor }}>{trendChar}</span> : null}
        <span>{label}</span>
      </div>
      <div className="flex items-baseline gap-2" style={{ fontFamily: SANS }}>
        <span
          style={{
            fontSize,
            lineHeight: 1,
            color: "var(--obd-fg)",
            fontWeight: 600,
            letterSpacing: "-0.03em",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {value}
        </span>
        {unit ? (
          <span
            style={{
              fontFamily: SANS,
              fontSize: 13,
              color: "var(--obd-fg-muted)",
              fontWeight: 500,
            }}
          >
            {unit}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** KPI compacto: label + número médio. Sem borda superior dura. */
export function NewsroomKpi({
  label,
  value,
  unit,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  unit?: string;
  tone?: "neutral" | "good" | "warn" | "bad" | "accent";
}) {
  const color =
    tone === "good"
      ? "var(--obd-good)"
      : tone === "warn"
      ? "var(--obd-warn)"
      : tone === "bad"
      ? "var(--obd-bad)"
      : tone === "accent"
      ? "var(--obd-accent)"
      : "var(--obd-fg)";
  return (
    <div className="py-2.5">
      <div
        className="text-[11px] mb-1"
        style={{ fontFamily: SANS, color: "var(--obd-fg-muted)", fontWeight: 500 }}
      >
        {label}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span
          style={{
            fontFamily: SANS,
            fontSize: 26,
            lineHeight: 1,
            color,
            fontWeight: 600,
            letterSpacing: "-0.02em",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {value}
        </span>
        {unit ? (
          <span
            style={{
              fontFamily: SANS,
              fontSize: 11,
              color: "var(--obd-fg-dim)",
              fontWeight: 500,
            }}
          >
            {unit}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Barra horizontal com track translúcido e fill suave. */
export function NewsroomBar({
  label,
  value,
  display,
  unit,
  max = 100,
  tone = "accent",
}: {
  label: string;
  value: number;
  display?: string;
  unit?: string;
  max?: number;
  tone?: "accent" | "good" | "warn" | "bad" | "info";
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const color =
    tone === "good"
      ? "var(--obd-good)"
      : tone === "warn"
      ? "var(--obd-warn)"
      : tone === "bad"
      ? "var(--obd-bad)"
      : tone === "info"
      ? "var(--obd-info)"
      : "var(--obd-accent)";
  return (
    <div className="py-2">
      <div className="flex items-baseline justify-between mb-1.5">
        <span
          className="text-[11px]"
          style={{ fontFamily: SANS, color: "var(--obd-fg-muted)", fontWeight: 500 }}
        >
          {label}
        </span>
        <span className="flex items-baseline gap-1">
          <span
            style={{
              fontFamily: SANS,
              fontSize: 16,
              color: "var(--obd-fg)",
              fontWeight: 600,
              fontVariantNumeric: "tabular-nums",
              letterSpacing: "-0.01em",
            }}
          >
            {display ?? value}
          </span>
          {unit ? (
            <span style={{ fontFamily: SANS, fontSize: 10, color: "var(--obd-fg-dim)" }}>
              {unit}
            </span>
          ) : null}
        </span>
      </div>
      <div
        style={{
          height: 6,
          background: "rgba(255,255,255,0.08)",
          position: "relative",
          overflow: "hidden",
          borderRadius: 999,
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${pct}%`,
            background: color,
            borderRadius: 999,
            boxShadow: `0 0 12px ${color}55`,
            transition: "width 300ms ease-out",
          }}
        />
      </div>
    </div>
  );
}

/** Linha de lista glass (kicker · label · valor · unidade). */
export function NewsroomRow({
  kicker,
  label,
  value,
  unit,
  trail,
  tone = "neutral",
}: {
  kicker?: string;
  label: string;
  value: string | number;
  unit?: string;
  trail?: ReactNode;
  tone?: "neutral" | "good" | "warn" | "bad" | "accent";
}) {
  const color =
    tone === "good"
      ? "var(--obd-good)"
      : tone === "warn"
      ? "var(--obd-warn)"
      : tone === "bad"
      ? "var(--obd-bad)"
      : tone === "accent"
      ? "var(--obd-accent)"
      : "var(--obd-fg)";
  return (
    <div
      className="flex items-center gap-3 py-2.5"
      style={{ borderTop: "1px solid var(--obd-border)" }}
    >
      {kicker ? (
        <span
          className="text-[10px] shrink-0 w-12"
          style={{
            fontFamily: MONO,
            color: "var(--obd-fg-dim)",
            letterSpacing: "0.06em",
          }}
        >
          {kicker}
        </span>
      ) : null}
      <span
        className="flex-1 min-w-0 truncate text-[13px]"
        style={{ fontFamily: SANS, color: "var(--obd-fg-muted)" }}
      >
        {label}
      </span>
      {trail}
      <span className="flex items-baseline gap-1 shrink-0">
        <span
          style={{
            fontFamily: SANS,
            fontSize: 15,
            color,
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {value}
        </span>
        {unit ? (
          <span style={{ fontFamily: SANS, fontSize: 10, color: "var(--obd-fg-dim)" }}>
            {unit}
          </span>
        ) : null}
      </span>
    </div>
  );
}

/** Ticker rolante horizontal estilo "Now Playing" iOS. */
export function NewsroomTicker({
  items,
}: {
  items: Array<{ label: string; value: string; tone?: "good" | "warn" | "bad" | "neutral" }>;
}) {
  if (!items.length) return null;
  const doubled = [...items, ...items];
  return (
    <div
      className="overflow-hidden relative"
      style={{
        height: 30,
        background: "rgba(255,255,255,0.04)",
        backdropFilter: "blur(20px) saturate(160%)",
        borderTop: "1px solid var(--obd-border)",
        borderBottom: "1px solid var(--obd-border)",
      }}
    >
      <div
        className="flex items-center gap-6 absolute whitespace-nowrap"
        style={{
          animation: "newsroom-ticker 60s linear infinite",
          height: "100%",
        }}
      >
        {doubled.map((it, i) => {
          const color =
            it.tone === "good"
              ? "var(--obd-good)"
              : it.tone === "warn"
              ? "var(--obd-warn)"
              : it.tone === "bad"
              ? "var(--obd-bad)"
              : "var(--obd-fg)";
          return (
            <span
              key={i}
              className="flex items-center gap-2 text-[11px]"
              style={{ fontFamily: SANS, fontWeight: 500 }}
            >
              <span style={{ color: "var(--obd-fg-dim)" }}>{it.label}</span>
              <span style={{ color, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                {it.value}
              </span>
              <span style={{ color: "var(--obd-fg-dim)" }}>·</span>
            </span>
          );
        })}
      </div>
      <style>{`
        @keyframes newsroom-ticker {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}
