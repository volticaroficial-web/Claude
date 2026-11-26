import type { ReactNode } from "react";
import { Link } from "@/components/app-router-link";
import { ArrowUpRight } from "lucide-react";

/**
 * Módulo do Hub — card independente do dashboard.
 * Componente exclusivo da VoltiCar (não usa o Card padrão do shadcn).
 */
export function HubModule({
  title,
  eyebrow,
  action,
  href,
  tone = "plain",
  className = "",
  bodyClassName = "",
  children,
}: {
  title?: ReactNode;
  eyebrow?: string;
  action?: { label: string; href: string };
  href?: string;
  tone?: "plain" | "muted" | "ink";
  className?: string;
  bodyClassName?: string;
  children?: ReactNode;
}) {
  const base =
    tone === "ink" ? "vc-panel-ink" : tone === "muted" ? "vc-panel-muted" : "vc-panel";

  const inner = (
    <div className={`${base} ${href ? "vc-lift cursor-pointer" : ""} flex flex-col overflow-hidden ${className}`}>
      {(title || eyebrow || action) && (
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="min-w-0">
            {eyebrow && <p className="vc-eyebrow mb-1">{eyebrow}</p>}
            {title && <h2 className="vc-display text-base break-words">{title}</h2>}
          </div>
          {action ? (
            <Link
              href={action.href}
              className="shrink-0 text-xs font-bold text-primary inline-flex items-center gap-1 hover:gap-1.5 transition-all"
            >
              {action.label} <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          ) : href ? (
            <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : null}
        </div>
      )}
      <div className={`flex-1 px-5 pb-5 ${bodyClassName}`}>{children}</div>
    </div>
  );

  return href ? <Link href={href} className="block h-full">{inner}</Link> : inner;
}