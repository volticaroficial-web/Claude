import { Link } from "@/components/app-router-link";
import { Home } from "lucide-react";
import { HubMobileMenu } from "@/components/hub/hub-mobile-menu";
import { HubActions } from "@/components/hub/hub-actions";

/**
 * Cabeçalho padrão do Hub usado em todas as páginas (exceto as que possuem
 * cabeçalho próprio). Desktop: botão Início + ações. Mobile: menu lateral,
 * logo e ações.
 */
export function HubPageHeader() {
  return (
    <>
      {/* Desktop */}
      <header className="hidden lg:flex items-center justify-between gap-6 px-8 pt-5 pb-4">
        <Link
          href="/"
          className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
        >
          <Home className="h-4 w-4" />
          Início
        </Link>
        <HubActions />
      </header>

      {/* Mobile — fixo no topo ao rolar */}
      <header data-vc-topbar="" className="lg:hidden sticky safe-sticky-top z-[900] flex items-center justify-between gap-2 px-4 pt-1.5 pb-2 border-b border-border/40 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
        <div className="flex items-center gap-2 min-w-0">
          <HubMobileMenu />
          <Link href="/" aria-label="Início" className="min-w-0">
            <img src="/logo-voltcar-sm.png" alt="VoltiCar" className="h-7 object-contain" />
          </Link>
        </div>
        <HubActions compact />
      </header>
    </>
  );
}