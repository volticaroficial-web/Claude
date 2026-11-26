import { useLocation } from "@/components/app-router-link";
import { Store, Car, Zap, Tag, ShoppingCart, Heart } from "lucide-react";
import checkEngineIcon from "@/assets/check-engine.png";
import { useIsIosApp } from "@/hooks/use-ios-app";



export function BottomNav() {
  const [location, navigate] = useLocation();
  const isIosApp = useIsIosApp();

  const isGarage = location.startsWith("/garagem");
  const isMapa = location === "/mapa-recarga";
  const isClassificados = location.startsWith("/classificados");
  const isMarket = location === "/marketplace" || location.startsWith("/oficinas") || location.startsWith("/oficina");
  const isLoja = location.startsWith("/loja");
  const isApoiar = location.startsWith("/apoiar");

  const allTabs = [
    {
      id: "classificados",
      label: "Classificados",
      icon: Tag,
      path: "/classificados",
      active: isClassificados,
    },
    {
      id: "market",
      label: "Serviços",
      icon: Store,
      path: "/oficinas",
      active: isMarket,
    },
    {
      id: "garage",
      label: "Garagem",
      icon: Car,
      path: "/garagem",
      active: isGarage,
    },
    {
      id: "mapa",
      label: "Recarga",
      icon: Zap,
      path: "/mapa-recarga",
      active: isMapa,
    },
    {
      id: "loja",
      label: "Loja",
      icon: ShoppingCart,
      path: "/loja",
      active: isLoja,
    },
    {
      id: "apoiar",
      label: "Apoiar",
      icon: Heart,
      path: "/apoiar",
      active: isApoiar,
    },
  ];

  // App iOS: aba de doação removida (App Store 3.1.1). Web/Android intactos.
  const tabs = isIosApp ? allTabs.filter((t) => t.id !== "apoiar") : allTabs;

  return (
    <>
      <nav
        className="fixed bottom-0 left-0 right-0 z-[1000] pointer-events-none"
        style={{
          paddingBottom: "calc(env(safe-area-inset-bottom) + 4px)",
          paddingLeft: "calc(env(safe-area-inset-left) + 12px)",
          paddingRight: "calc(env(safe-area-inset-right) + 12px)",
          paddingTop: "8px",
        }}
      >
        <div className="vc-tabbar pointer-events-auto mx-auto max-w-[480px] h-[60px] flex items-center justify-between px-1.5 rounded-full">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const shortLabel = tab.id === "classificados" ? "Classif." : tab.id === "apoiar" ? "Apoiar" : tab.id === "mapa" ? "Postos" : tab.label;
            const isGarageTab = tab.id === "garage";
            const isApoiarTab = tab.id === "apoiar";
            return (
              <button
                key={tab.id}
                onClick={() => navigate(tab.path)}
                aria-label={tab.label}
                className={`flex-1 min-w-0 flex flex-col items-center justify-center transition-all duration-300 ${
                  tab.active ? "" : "opacity-80 active:scale-95 active:opacity-100"
                }`}
              >
                <div
                  className={
                    isGarageTab
                      ? "h-7 flex items-center justify-center"
                      : isApoiarTab
                      ? tab.active
                        ? "vc-tab-active h-7 flex items-center justify-center rounded-full px-1.5 transition-all duration-200"
                        : "h-7 flex items-center justify-center"
                      : tab.active
                      ? "vc-tab-active h-7 flex items-center justify-center rounded-full px-1.5 transition-all duration-200"
                      : "h-7 flex items-center justify-center"
                  }
                >
                  {isGarageTab && isIosApp ? (
                    <img
                      src={checkEngineIcon}
                      alt="Garagem"
                      className="h-[22px] w-[22px] object-contain"
                    />
                  ) : isGarageTab ? (
                    <Car
                      className={tab.active ? "h-[18px] w-[18px] text-primary" : "h-5 w-5 text-foreground/85"}
                      strokeWidth={tab.active ? 2.5 : 2.2}
                    />
                  ) : isApoiarTab ? (
                    <Icon
                      className={
                        tab.active
                          ? "h-[18px] w-[18px] text-rose-600 dark:text-rose-400"
                          : "h-5 w-5 text-rose-500"
                      }
                      fill="currentColor"
                      strokeWidth={tab.active ? 2.5 : 2}
                    />
                  ) : (
                    <Icon
                      className={tab.active ? "h-[18px] w-[18px] text-emerald-700 dark:text-emerald-400" : "h-5 w-5 text-foreground/85"}
                      strokeWidth={tab.active ? 2.5 : 2.2}
                    />
                  )}
                </div>


                <span
                  className={`block w-full text-center leading-none tracking-tight whitespace-nowrap mt-0.5 ${
                    tab.active
                      ? isApoiarTab
                        ? "font-semibold text-rose-600 dark:text-rose-400"
                        : "font-semibold text-emerald-700 dark:text-emerald-400"
                      : "font-semibold text-foreground/85"
                  }`}
                  style={{ fontSize: "clamp(9px, 2.2vw, 10px)" }}
                >
                  <span className="hidden min-[400px]:inline">{tab.label}</span>
                  <span className="inline min-[400px]:hidden">{shortLabel}</span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}



