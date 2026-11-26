import { useState, useEffect, useRef, type ReactNode } from "react";
import { Link } from "wouter";
import {
  LayoutDashboard, Car, Heart, MessageCircle, ShoppingBag, BatteryCharging,
  FileText, LineChart, User, Wrench, HelpCircle, Menu, Search, LogOut, ExternalLink, X,
} from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { NotificationBell } from "@/components/notification-bell";
import { useMessageUnreadCount } from "@/hooks/use-message-unread-count";

export type ConsoleSection =
  | "dashboard" | "veiculos" | "servicos" | "orcamentos" | "estatisticas" | "conta";

type NavItem =
  | { kind: "section"; id: ConsoleSection; label: string; Icon: typeof Car }
  | { kind: "link"; href: string; label: string; Icon: typeof Car; badge?: number };

export function useConsoleNav(unread: number): NavItem[][] {
  return [
    [
      { kind: "section", id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
      { kind: "section", id: "veiculos", label: "Meus Veículos", Icon: Car },
      { kind: "section", id: "estatisticas", label: "Estatísticas", Icon: LineChart },
    ],
    [
      { kind: "link", href: "/mensagens", label: "Mensagens", Icon: MessageCircle, badge: unread },
      { kind: "link", href: "/favoritos", label: "Favoritos", Icon: Heart },
      { kind: "section", id: "orcamentos", label: "Orçamentos", Icon: FileText },
      { kind: "section", id: "servicos", label: "Meus Serviços", Icon: Wrench },
    ],
    [
      { kind: "link", href: "/garagem", label: "Minha Garagem", Icon: BatteryCharging },
      { kind: "link", href: "/loja", label: "Loja", Icon: ShoppingBag },
    ],
    [
      { kind: "section", id: "conta", label: "Minha Conta", Icon: User },
      { kind: "link", href: "/guia", label: "Ajuda", Icon: HelpCircle },
    ],
  ];
}

function NavList({
  groups, active, onSelect,
}: {
  groups: NavItem[][];
  active: ConsoleSection;
  onSelect: (s: ConsoleSection) => void;
}) {
  const base =
    "w-full flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150";
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
      {groups.map((group, gi) => (
        <div key={gi} className="space-y-0.5">
          {group.map((item) =>
            item.kind === "section" ? (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`${base} ${
                  active === item.id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-surface-2 hover:text-foreground"
                }`}
              >
                <item.Icon className="h-[17px] w-[17px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className={`${base} text-muted-foreground hover:bg-surface-2 hover:text-foreground`}
              >
                <item.Icon className="h-[17px] w-[17px] shrink-0" />
                <span className="truncate flex-1 text-left">{item.label}</span>
                {item.badge ? (
                  <span className="h-5 min-w-5 px-1.5 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold grid place-items-center">
                    {item.badge > 9 ? "9+" : item.badge}
                  </span>
                ) : (
                  <ExternalLink className="h-3.5 w-3.5 opacity-40 shrink-0" />
                )}
              </Link>
            ),
          )}
          {gi < groups.length - 1 && <div className="pt-3"><div className="h-px bg-border" /></div>}
        </div>
      ))}
    </nav>
  );
}

export type ConsoleSuggestion = {
  id: string;
  label: string;
  sub?: string;
  group?: string;
  onSelect: () => void;
};

function SuggestionList({
  items, activeIndex, onHover, onPick,
}: {
  items: ConsoleSuggestion[];
  activeIndex: number;
  onHover: (i: number) => void;
  onPick: (s: ConsoleSuggestion) => void;
}) {
  return (
    <ul
      role="listbox"
      className="absolute z-50 left-0 right-0 top-[calc(100%+6px)] max-h-[320px] overflow-y-auto rounded-xl border border-border bg-surface shadow-xl py-1"
      data-testid="painel-search-suggestions"
    >
      {items.map((s, i) => (
        <li key={s.id}>
          <button
            type="button"
            role="option"
            aria-selected={i === activeIndex}
            onMouseEnter={() => onHover(i)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(s)}
            className={`w-full text-left px-3 py-2 flex items-center justify-between gap-3 ${
              i === activeIndex ? "bg-surface-2" : ""
            }`}
          >
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold truncate">{s.label}</span>
              {s.sub && <span className="block text-[11px] text-muted-foreground truncate">{s.sub}</span>}
            </span>
            {s.group && (
              <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">{s.group}</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Shell do painel do usuário no estilo console SaaS: sidebar fixa no desktop,
 * drawer no mobile e header com busca, notificações e conta.
 */
export function ConsoleShell({
  active,
  onSelect,
  title,
  subtitle,
  search,
  onSearch,
  searchPlaceholder = "Pesquisar…",
  suggestions = [],
  actions,
  user,
  onLogout,
  children,
}: {
  active: ConsoleSection;
  onSelect: (s: ConsoleSection) => void;
  title: string;
  subtitle?: string;
  search: string;
  onSearch: (v: string) => void;
  /** Quando null, o campo de busca é ocultado (seção sem conteúdo pesquisável). */
  searchPlaceholder?: string | null;
  /** Sugestões exibidas logo abaixo do campo enquanto o usuário digita. */
  suggestions?: ConsoleSuggestion[];
  actions?: ReactNode;
  user: { name: string; email: string };
  onLogout: () => void;
  children: ReactNode;
}) {
  const unread = useMessageUnreadCount();
  const groups = useConsoleNav(unread);
  const [drawer, setDrawer] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const showSuggestions = open && search.trim().length > 0 && suggestions.length > 0;

  useEffect(() => { setActiveIndex(0); }, [search]);

  useEffect(() => {
    function onDocDown(e: MouseEvent) {
      if (!searchBoxRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  function pick(s: ConsoleSuggestion) {
    setOpen(false);
    s.onSelect();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") { setOpen(false); return; }
    if (!showSuggestions) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const s = suggestions[activeIndex];
      if (s) pick(s);
    }
  }

  const initials = user.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();

  function select(s: ConsoleSection) {
    onSelect(s);
    setDrawer(false);
  }

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex">
      {/* Sidebar desktop */}
      <aside className="hidden lg:flex w-[236px] shrink-0 flex-col border-r border-border bg-surface sticky top-0 h-[100dvh]">
        <Link href="/" className="flex items-center h-16 px-5 border-b border-border">
          <img src="/logo-voltcar-sm.png" alt="VoltiCar" className="h-8 object-contain" />
        </Link>
        <NavList groups={groups} active={active} onSelect={select} />
        <button
          type="button"
          onClick={onLogout}
          className="m-3 flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-muted-foreground hover:text-destructive transition-colors"
        >
          <LogOut className="h-[17px] w-[17px]" /> Sair
        </button>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header */}
        <header
          className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-xl"
          style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        >
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 lg:px-6 h-14 lg:h-16">
            <div className="flex items-center gap-2 min-w-0">
              <Sheet open={drawer} onOpenChange={setDrawer}>
                <SheetTrigger asChild>
                  <button
                    type="button"
                    aria-label="Abrir menu"
                    className="lg:hidden h-9 w-9 grid place-items-center rounded-lg border border-border bg-surface active:scale-95 transition-transform"
                  >
                    <Menu className="h-[18px] w-[18px]" />
                  </button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[268px] p-0 bg-surface flex flex-col">
                  <div className="px-5 flex items-center h-16 border-b border-border" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
                    <Link href="/" onClick={() => setDrawer(false)} aria-label="Ir para a página inicial">
                      <img src="/logo-voltcar-sm.png" alt="VoltiCar" className="h-8 object-contain" />
                    </Link>
                  </div>
                  <NavList groups={groups} active={active} onSelect={select} />
                </SheetContent>
              </Sheet>
              <div className="min-w-0 hidden sm:block">
                <h1 className="text-[15px] font-bold leading-tight truncate">{title}</h1>
                {subtitle && <p className="text-[11px] text-muted-foreground truncate">{subtitle}</p>}
              </div>
            </div>

            <div className="relative min-w-0" ref={searchBoxRef}>
              {searchPlaceholder !== null && (
                <>
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => { onSearch(e.target.value); setOpen(true); }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={onKeyDown}
                    role="combobox"
                    aria-expanded={showSuggestions}
                    aria-autocomplete="list"
                    placeholder={searchPlaceholder}
                    aria-label="Pesquisar no painel"
                    data-testid="painel-search"
                    className="w-full h-9 rounded-lg border border-border bg-surface pl-9 pr-8 text-sm outline-none focus:border-primary/50 transition-colors"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label="Limpar pesquisa"
                      onClick={() => { onSearch(""); setOpen(false); }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 grid place-items-center rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {showSuggestions && (
                    <SuggestionList
                      items={suggestions}
                      activeIndex={activeIndex}
                      onHover={setActiveIndex}
                      onPick={pick}
                    />
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href="/mensagens"
                aria-label="Mensagens"
                className="relative h-9 w-9 grid place-items-center rounded-lg text-muted-foreground hover:text-primary hover:bg-surface-2 transition-colors"
              >
                <MessageCircle className="h-[18px] w-[18px]" />
                {unread > 0 && (
                  <span className="absolute top-1 right-1 h-4 min-w-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold grid place-items-center">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
              <span className="h-9 w-9 grid place-items-center rounded-lg text-muted-foreground">
                <NotificationBell />
              </span>
              <button
                type="button"
                onClick={() => select("conta")}
                className="flex items-center gap-2 h-9 rounded-lg border border-border bg-surface pl-1 pr-1 sm:pr-3 hover:border-primary/40 transition-colors"
              >
                <span className="h-7 w-7 grid place-items-center rounded-md bg-primary/15 text-primary text-[11px] font-bold">
                  {initials}
                </span>
                <span className="hidden sm:block text-[13px] font-semibold max-w-[110px] truncate">
                  {user.name.split(" ")[0]}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Conteúdo */}
        <main className="flex-1 min-w-0 px-4 lg:px-6 py-5 lg:py-6 pb-28 lg:pb-10">
          <div className="max-w-[1240px] mx-auto space-y-6">
            {(actions || subtitle) && (
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl lg:text-2xl font-extrabold tracking-tight truncate">{title}</h2>
                  {subtitle && <p className="text-sm text-muted-foreground truncate">{subtitle}</p>}
                </div>
                {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}