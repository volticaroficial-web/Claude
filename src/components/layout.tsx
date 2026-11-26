import { Link, useLocation } from "@/components/app-router-link";
import { Menu, LogOut, LayoutDashboard, ChevronDown, Route, MessageCircle, Tag, User, Users, Heart, Zap, Mail, Phone } from "lucide-react";
import { BottomNav } from "@/components/bottom-nav";
import { NotificationBell } from "@/components/notification-bell";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useMessageUnreadCount } from "@/hooks/use-message-unread-count";
import { isNative } from "@/lib/native/platform";
import { useIsIosApp } from "@/hooks/use-ios-app";
import { HubSidebar } from "@/components/hub/hub-sidebar";
import { HubPageHeader } from "@/components/hub/hub-page-header";
import { VolticarListingsDialog } from "@/components/volticar-listings-dialog";
import { useTopbarOffset } from "@/hooks/use-topbar-offset";

export function Layout({
  children,
  embed = false,
  dashboard = true,
  hubHeader = true,
}: {
  children: React.ReactNode;
  embed?: boolean;
  /** Ativa o shell de dashboard do Hub (sidebar fixa no desktop). */
  dashboard?: boolean;
  /** Renderiza o cabeçalho padrão do Hub (páginas com cabeçalho próprio usam false). */
  hubHeader?: boolean;
}) {
  if (embed) return <div className="min-h-[100dvh] flex flex-col bg-background text-foreground font-sans">{children}</div>;
  const [location, navigate] = useLocation();
  const { user, logout } = useAuth();
  const unreadCount = useMessageUnreadCount();
  const isIosApp = useIsIosApp();
  useTopbarOffset();

  const isRecarga = location.startsWith("/mapa-recarga") || location.startsWith("/adicionar-eletroposto");

  const baseNavItems: { label: string; path: string; external?: string }[] = isRecarga
    ? [
        { label: "Mapa de Recarga", path: "/mapa-recarga" },
        { label: "Adicionar Eletroposto", path: "/adicionar-eletroposto" },
      ]
    : [
        { label: "Classificados", path: "/classificados" },
        { label: "Serviços", path: "/oficinas" },
        { label: "Garagem", path: "/garagem" },
        { label: "Recarga", path: "/mapa-recarga" },
        { label: "Comunidade", path: "/comunidade" },
        { label: "Loja", path: "/loja" },
      ];

  const navItems = baseNavItems;

  async function handleLogout() {
    await logout();
    navigate("/entrar");
  }

  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : "U";

  return (
    <div
      className="min-h-[100dvh] flex flex-col bg-background text-foreground font-sans md:!pt-0"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      {/* Faixa opaca sobre a status bar (relógio/bateria) no app nativo */}
      <div className="safe-status-bar md:hidden" aria-hidden="true" />
      <VolticarListingsDialog />
      <header
        data-vc-topbar=""
        className={`sticky safe-sticky-top z-[1000] w-full border-b border-border/40 bg-background/70 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60 ${
          dashboard ? "hidden" : "hidden md:block"
        }`}
      >
        <div className={`container mx-auto px-4 flex items-center justify-between ${isRecarga ? "h-12 md:h-14" : "h-12 md:h-14"}`}>
          {/* Logo: ícone-only no mobile (padrão Instagram/iOS), completo no desktop */}
          <Link href="/" className="flex items-center transition-opacity hover:opacity-80">
            <span className="md:hidden flex items-center justify-center w-9 h-9 bg-primary rounded-xl shadow-lg shadow-primary/20">
              <Zap className="w-5 h-5 text-primary-foreground fill-primary-foreground" />
            </span>
            <img src="/logo-voltcar-sm.png" alt="VoltiCar" width={160} height={40} decoding="async" className={`hidden md:block ${isRecarga ? "h-7 md:h-8" : "h-8"} object-contain`} />
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              item.external ? (
                <a
                  key={item.path}
                  href={item.external}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-primary text-muted-foreground"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`transition-colors hover:text-primary ${location === item.path ? "text-primary" : "text-muted-foreground"}`}
                >
                  {item.label}
                </Link>
              )
            ))}
            {isRecarga && (
              <button
                onClick={() => {
                  if (location.startsWith("/mapa-recarga")) {
                    window.dispatchEvent(new CustomEvent("open-route-planner"));
                  } else {
                    navigate("/mapa-recarga?planner=1");
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 transition-colors"
              >
                <Route className="w-4 h-4" />
                Planejar Rota
              </button>
            )}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                <NotificationBell />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => navigate("/favoritos")}
                  title="Meus Favoritos"
                  className="text-muted-foreground hover:text-primary"
                >
                  <Heart className="h-5 w-5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => navigate("/mensagens")}
                  title="Mensagens"
                  className="relative text-muted-foreground hover:text-primary"
                >
                  <MessageCircle className="h-5 w-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center leading-none">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="flex items-center gap-2 px-2">
                      <Avatar className="h-7 w-7">
                        <AvatarFallback className="bg-primary/20 text-primary text-xs font-bold">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-medium max-w-[120px] truncate">{user.name}</span>
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    {user.role === "user" ? (
                      <>
                        <DropdownMenuItem onClick={() => navigate("/meu-painel")}>
                          <User className="h-4 w-4 mr-2" />
                          Meu Painel
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate("/mensagens")}>
                          <MessageCircle className="h-4 w-4 mr-2" />
                          Mensagens
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate("/favoritos")}>
                          <Heart className="h-4 w-4 mr-2" />
                          Meus Favoritos
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate("/garagem")}>
                          <Tag className="h-4 w-4 mr-2" />
                          Garagem
                        </DropdownMenuItem>
                      </>
                    ) : (
                      <>
                        <DropdownMenuItem onClick={() => navigate("/painel")}>
                          <LayoutDashboard className="h-4 w-4 mr-2" />
                          Painel de Controle
                        </DropdownMenuItem>
                        {user.role === "admin" && (
                          <DropdownMenuItem onClick={() => navigate("/admin")}>
                            Administração
                          </DropdownMenuItem>
                        )}
                      </>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
                      <LogOut className="h-4 w-4 mr-2" />
                      Sair
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Button variant="outline" size="sm" asChild>
                <Link href={isRecarga ? "/recarga/entrar" : "/entrar"}>Entrar</Link>
              </Button>
            )}
          </div>

          {/* Mobile Nav — glass minimalista: favoritos, alertas, avatar (avatar abre o drawer) */}
          <div className="flex items-center gap-3 md:hidden text-foreground/80">
            {user && (
              <>
                <button
                  onClick={() => navigate("/favoritos")}
                  className="p-1 hover:text-primary transition-colors"
                  aria-label="Favoritos"
                >
                  <Heart className="h-[22px] w-[22px]" />
                </button>
                <div className="p-1">
                  <NotificationBell />
                </div>
              </>
            )}
          <Sheet>
            <SheetTrigger asChild>
              {user ? (
                <button
                  className="relative -mr-1 rounded-full border-2 border-primary/20 p-0.5 focus:outline-none focus:ring-2 focus:ring-primary/40"
                  aria-label="Abrir menu"
                >
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-primary/15 text-primary text-[11px] font-bold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-destructive ring-2 ring-background" aria-hidden="true" />
                  )}
                  <span className="sr-only">Menu</span>
                </button>
              ) : (
                <Button variant="ghost" size="icon" className="-mr-2">
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Menu</span>
                </Button>
              )}
            </SheetTrigger>
            <SheetContent side="right" className="w-[80vw] sm:w-[350px]">
              <div className="flex flex-col gap-6 py-6">
                <Link href="/">
                  <img src="/logo-voltcar-sm.png" alt="VoltiCar" className="h-10 object-contain" />
                </Link>
                {user && (
                  <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/40 p-3">
                    <Avatar className="h-10 w-10 shrink-0">
                      <AvatarFallback className="bg-primary/20 text-primary text-sm font-bold">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{user.name}</p>
                      {user.email && (
                        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                      )}
                    </div>
                  </div>
                )}
                {user && (
                  <div className="grid grid-cols-3 gap-2">
                    <Link
                      href="/mensagens"
                      className="relative flex flex-col items-center gap-1 rounded-xl border border-border/60 py-3 text-xs font-medium text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
                    >
                      <MessageCircle className="h-5 w-5" />
                      Mensagens
                      {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-2 h-4 min-w-[16px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center leading-none">
                          {unreadCount > 9 ? "9+" : unreadCount}
                        </span>
                      )}
                    </Link>
                    <Link
                      href="/favoritos"
                      className="flex flex-col items-center gap-1 rounded-xl border border-border/60 py-3 text-xs font-medium text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
                    >
                      <Heart className="h-5 w-5" />
                      Favoritos
                    </Link>
                    <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-border/60 py-3 text-xs font-medium text-muted-foreground">
                      <NotificationBell />
                      <span>Alertas</span>
                    </div>
                  </div>
                )}
                <nav className="flex flex-col gap-4">
                  {navItems.map((item) => (
                    item.external ? (
                      <a
                        key={item.path}
                        href={item.external}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-lg font-medium transition-colors hover:text-primary text-muted-foreground"
                      >
                        {item.label}
                      </a>
                    ) : (
                      <Link
                        key={item.path}
                        href={item.path}
                        className={`text-lg font-medium transition-colors hover:text-primary ${location === item.path ? "text-primary" : "text-muted-foreground"}`}
                      >
                        {item.label}
                      </Link>
                    )
                  ))}
                  {isRecarga && (
                    <button
                      onClick={() => {
                        if (location.startsWith("/mapa-recarga")) {
                          window.dispatchEvent(new CustomEvent("open-route-planner"));
                        } else {
                          navigate("/mapa-recarga?planner=1");
                        }
                      }}
                      className="flex items-center gap-2 text-lg font-medium text-primary hover:text-primary/80 transition-colors"
                    >
                      <Route className="w-5 h-5" />
                      Planejar Rota
                    </button>
                  )}
                  <div className="h-px bg-border my-2" />
                  <div className="h-px bg-border" />
                  {user ? (
                    <>
                      {user.role === "user" ? (
                        <>
                          <Link href="/meu-painel" className="text-lg font-medium text-muted-foreground hover:text-primary">
                            Meu Painel
                          </Link>
                          <Link href="/garagem" className="text-lg font-medium text-muted-foreground hover:text-primary">
                            Garagem
                          </Link>
                        </>
                      ) : (
                        <Link href="/painel" className="text-lg font-medium text-muted-foreground hover:text-primary">
                          Painel de Controle
                        </Link>
                      )}
                      <button
                        onClick={handleLogout}
                        className="text-left text-lg font-medium text-destructive hover:text-destructive/80"
                      >
                        Sair
                      </button>
                    </>
                  ) : (
                    <Link href={isRecarga ? "/recarga/entrar" : "/entrar"} className="text-lg font-medium text-primary">
                      Entrar
                    </Link>
                  )}
                </nav>
              </div>
            </SheetContent>
          </Sheet>
          </div>
        </div>
      </header>


      <div className={dashboard ? "flex flex-1 min-w-0" : "contents"}>
        {dashboard && <HubSidebar />}
        <div className={dashboard ? "flex-1 min-w-0 flex flex-col" : "contents"}>
          {dashboard && hubHeader && <HubPageHeader />}
          <main className="flex-1 flex flex-col">
            {children}
          </main>

          <div className={dashboard ? "lg:hidden" : undefined}>
            <BottomNav />
          </div>

          {!isRecarga && (
          <footer className="border-t border-border bg-surface mt-auto pb-24 md:pb-12">
        <div className="container mx-auto px-4 lg:px-8 py-12 lg:py-14">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 lg:gap-10 mb-10">
            {/* Brand */}
            <div className="md:col-span-1">
              <Link href="/" className="flex items-center mb-4">
                <img src="/logo-voltcar-sm.png" alt="VoltiCar" className="h-8 object-contain" />
              </Link>
              <p className="text-sm text-muted-foreground break-words max-w-[240px]">
                Hub de mobilidade elétrica no Brasil.
              </p>
            </div>

            {/* Explore */}
            <div>
              <h3 className="vc-eyebrow mb-4">Explorar</h3>
              <ul className="space-y-2.5">
                <li><Link href="/oficinas" className="text-sm text-muted-foreground hover:text-primary transition-colors">Oficinas</Link></li>
                <li><Link href="/oficinas?providerType=servicos" className="text-sm text-muted-foreground hover:text-primary transition-colors">Serviços</Link></li>
                <li><Link href="/mapa-recarga" className="text-sm text-muted-foreground hover:text-primary transition-colors">Mapa de Recarga</Link></li>
                <li><Link href="/classificados" className="text-sm text-muted-foreground hover:text-primary transition-colors">Classificados</Link></li>
                <li><Link href="/guia" className="text-sm text-muted-foreground hover:text-primary transition-colors">Guia de carros elétricos</Link></li>
                <li>
                  <a href="https://volticar.com.br/" target="_blank" rel="noopener" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Site VoltiCar
                  </a>
                </li>
              </ul>
            </div>

            {/* Parceiros */}
            <div>
              <h3 className="vc-eyebrow mb-4">Parceiros</h3>
              <ul className="space-y-2.5">
                <li><Link href="/cadastrar-oficina" className="text-sm text-muted-foreground hover:text-primary transition-colors">Anuncie sua oficina</Link></li>
                <li><Link href="/adicionar-eletroposto" className="text-sm text-muted-foreground hover:text-primary transition-colors">Adicionar Eletroposto</Link></li>
                <li><Link href="/cadastrar-oficina?tipo=servico" className="text-sm text-muted-foreground hover:text-primary transition-colors">Destaque seu Eletroposto</Link></li>
                {!isNative() && (
                  <li><Link href="/baixar" className="text-sm text-muted-foreground hover:text-primary transition-colors">Baixe o App</Link></li>
                )}
              </ul>
            </div>

            {/* Contato */}
            <div>
              <h3 className="vc-eyebrow mb-4">Contato</h3>
              <ul className="space-y-2.5">
                <li>
                  <a href="mailto:contato@volticar.com.br" className="text-sm text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    contato@volticar.com.br
                  </a>
                </li>
                <li>
                  <a href="https://wa.me/5516999646345" target="_blank" rel="noopener noreferrer" className="text-sm text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    (16) 99964-6345
                  </a>
                </li>
              </ul>
            </div>

            {/* Links */}
            <div>
              <h3 className="vc-eyebrow mb-4">Legal</h3>
              <ul className="space-y-2.5">
                <li><Link href="/termos" className="text-sm text-muted-foreground hover:text-primary transition-colors">Termos</Link></li>
                <li><Link href="/privacidade" className="text-sm text-muted-foreground hover:text-primary transition-colors">Privacidade</Link></li>
                {!isIosApp && (
                  <li>
                    <Link href="/apoiar" className="text-sm text-rose-600 hover:text-rose-700 transition-colors inline-flex items-center gap-1.5 font-medium">
                      <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                      Apoiar o projeto
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="border-t border-border pt-8 text-center">
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} VoltiCar. Encontre a oficina ideal para seu elétrico.
            </p>
          </div>
        </div>
          </footer>
          )}
        </div>
      </div>
    </div>
  );
}
