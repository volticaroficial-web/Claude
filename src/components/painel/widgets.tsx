import type { ReactNode } from "react";
import { motion } from "framer-motion";

/** Cartão de indicador do console (KPI). */
export function Kpi({
  label, value, hint, Icon, tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  Icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "primary";
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-xl border border-border bg-surface p-4 hover:shadow-sm hover:border-primary/30 transition-all duration-200"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">{label}</p>
        <Icon className={`h-4 w-4 shrink-0 ${tone === "primary" ? "text-primary" : "text-muted-foreground"}`} />
      </div>
      <p className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground truncate">{hint}</p>}
    </motion.div>
  );
}

/** Painel/área do console com cabeçalho discreto. */
export function Panel({
  title, description, action, children, className = "",
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-border bg-surface overflow-hidden ${className}`}>
      {(title || action) && (
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 border-b border-border">
          <div className="min-w-0">
            {title && <h3 className="text-sm font-bold truncate">{title}</h3>}
            {description && <p className="text-[11px] text-muted-foreground truncate">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ Icon, title, description, action }: {
  Icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="px-6 py-12 text-center">
      <Icon className="h-9 w-9 mx-auto text-muted-foreground/40 mb-3" />
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto break-words">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="p-4 space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-11 rounded-lg bg-muted/60 animate-pulse" />
      ))}
    </div>
  );
}