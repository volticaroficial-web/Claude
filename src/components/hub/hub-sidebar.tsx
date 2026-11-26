import { Link, useLocation } from "@/components/app-router-link";
import {
  LayoutGrid, Tag, BatteryCharging, Wrench, Zap, ShoppingBag,
  Newspaper, Users, LineChart, Heart,
} from "lucide-react";
import { useIsIosApp } from "@/hooks/use-ios-app";

export const HUB_NAV = [
  { label: "Início", href: "/", Icon: LayoutGrid },
  { label: "Classificados", href: "/classificados", Icon: Tag },
  { label: "Minha Garagem", href: "/garagem", Icon: BatteryCharging },
  { label: "Oficinas", href: "/oficinas", Icon: Wrench },
  { label: "Eletropostos", href: "/mapa-recarga", Icon: Zap },
  { label: "Peças & Loja", href: "/loja", Icon: ShoppingBag },
  { label: "Guias", href: "/guia", Icon: Newspaper },
  { label: "Comunidade", href: "/comunidade", Icon: Users },
  { label: "Meu Painel", href: "/meu-painel", Icon: LineChart },
];

const NAV = HUB_NAV;

/** Barra lateral fixa do Hub — visível apenas no desktop (lg+). */
export function HubSidebar() {
  const [location] = useLocation();
  const isIosApp = useIsIosApp();

  return (
    <aside className="hidden lg:flex w-[248px] shrink-0 flex-col border-r border-border bg-surface px-4 py-6 sticky top-0 h-[100dvh]">
      <Link href="/" className="flex items-center px-2 mb-8">
        <img src="/logo-voltcar-sm.png" alt="VoltiCar" className="h-9 object-contain" />
      </Link>

      <nav className="flex-1 space-y-1">
        {NAV.map(({ label, href, Icon }) => {
          const active = href === "/" ? location === "/" : location.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-background hover:text-foreground"
              }`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </nav>

      {!isIosApp && (
        <Link href="/apoiar" className="mt-6 block rounded-2xl border border-border bg-surface-2 p-4">
          <p className="vc-eyebrow mb-1">Projeto independente</p>
          <p className="text-sm font-semibold leading-snug mb-3 break-words">Ajude a manter o Hub no ar</p>
          <span className="vc-btn w-full text-[13px]">
            <Heart className="h-4 w-4" /> Apoiar
          </span>
        </Link>
      )}
    </aside>
  );
}