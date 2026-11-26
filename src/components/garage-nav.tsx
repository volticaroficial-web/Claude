import { useLocation } from "wouter";
import { LogOut, User, ChevronLeft, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { BottomNav } from "@/components/bottom-nav";
import { useTheme } from "@/components/theme-provider";

interface GarageNavProps {
  showBack?: boolean;
  backLabel?: string;
  backPath?: string;
  title?: string;
}

export function GarageNav({ showBack, backLabel = "Minha Garagem", backPath = "/garagem", title }: GarageNavProps = {}) {
  const [, navigate] = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();

  return (
    <>
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xl border-b border-slate-200">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          {showBack ? (
            <button
              onClick={() => navigate(backPath)}
              className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 transition-colors text-sm -ml-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{backLabel}</span>
            </button>
          ) : (
            <button onClick={() => navigate("/garagem")} className="flex items-center gap-2 shrink-0">
              <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center shadow-sm shadow-blue-600/30">
                <span className="text-white text-xs font-bold">V</span>
              </div>
              <span className="text-slate-900 font-bold text-base tracking-tight">VoltiCar</span>
            </button>
          )}

          {title && (
            <h1 className="text-slate-900 font-bold text-sm absolute left-1/2 -translate-x-1/2 truncate max-w-[160px]">{title}</h1>
          )}

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={toggle}
              className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors text-slate-400 hover:text-slate-600"
              title={theme === "dark" ? "Modo claro" : "Modo escuro"}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1.5 text-sm">
                  <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
                    <User className="w-3.5 h-3.5 text-blue-600" />
                  </div>
                  <span className="text-slate-700 text-sm font-medium">{user.name.split(" ")[0]}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => { await logout(); navigate("/garagem/entrar"); }}
                  className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 h-8 w-8 p-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                onClick={() => navigate("/garagem/entrar")}
                className="bg-blue-600 hover:bg-blue-700 text-white h-8 text-xs shadow-sm"
              >
                Entrar
              </Button>
            )}
          </div>
        </div>
      </header>
      <BottomNav />
    </>
  );
}
