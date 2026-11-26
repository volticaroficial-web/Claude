import { useState } from "react";
import { Link, useLocation } from "@/components/app-router-link";
import { Menu, Heart } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { HUB_NAV } from "@/components/hub/hub-sidebar";
import { useIsIosApp } from "@/hooks/use-ios-app";

/**
 * Menu lateral do Hub para mobile — mesma navegação da sidebar do desktop,
 * aberta em drawer a partir de um botão compacto.
 */
export function HubMobileMenu({ className = "" }: { className?: string }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const isIosApp = useIsIosApp();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Abrir menu"
          className={`shrink-0 flex items-center justify-center h-9 w-9 rounded-full border border-border/60 bg-background/95 backdrop-blur-md shadow-lg active:scale-95 transition-transform ${className}`}
        >
          <Menu className="h-[18px] w-[18px] text-foreground" />
        </button>
      </SheetTrigger>

      <SheetContent
        side="left"
        className="w-[280px] p-0 bg-surface flex flex-col"
      >
        <div
          className="px-4 pb-4 flex items-center"
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 20px)" }}
        >
          <Link href="/" onClick={() => setOpen(false)} aria-label="Ir para a página inicial">
            <img src="/logo-voltcar-sm.png" alt="VoltiCar" className="h-9 object-contain" />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
          {HUB_NAV.map(({ label, href, Icon }) => {
            const active = href === "/" ? location === "/" : location.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground active:bg-background"
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="truncate">{label}</span>
              </Link>
            );
          })}
        </nav>

        {!isIosApp && (
          <div className="p-3" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
            <Link
              href="/apoiar"
              onClick={() => setOpen(false)}
              className="block rounded-2xl border border-border bg-surface-2 p-4"
            >
              <p className="vc-eyebrow mb-1">Projeto independente</p>
              <p className="text-sm font-semibold leading-snug mb-3 break-words">Ajude a manter o Hub no ar</p>
              <span className="vc-btn w-full text-[13px]">
                <Heart className="h-4 w-4" /> Apoiar
              </span>
            </Link>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}