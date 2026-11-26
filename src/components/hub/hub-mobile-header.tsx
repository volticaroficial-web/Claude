import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { HubMobileMenu } from "@/components/hub/hub-mobile-menu";
import { HubActions } from "@/components/hub/hub-actions";
import { HubSearch } from "@/components/hub/hub-search";
import { useAuth } from "@/hooks/use-auth";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

/**
 * Cabeçalho do Hub no mobile: menu lateral (drawer), saudação/cidade e busca.
 * Visível apenas abaixo de lg — no desktop o HubTopbar assume.
 */
export function HubMobileHeader({ city }: { city?: string | null }) {
  const { user } = useAuth();
  const [greet, setGreet] = useState("Bom dia");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setGreet(greeting());
    setHydrated(true);
  }, []);

  return (
    <header data-vc-topbar="" className="lg:hidden sticky safe-sticky-top z-[900] px-4 pt-1.5 pb-2 border-b border-border/40 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <HubMobileMenu />
        <div className="min-w-0">
          <div className="vc-display text-lg truncate">
            {greet}
            {user?.name ? `, ${user.name.split(" ")[0]}` : ""}
          </div>
          <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
            {hydrated && city ? (
              <>
                <MapPin className="h-3 w-3 shrink-0" /> {city}
              </>
            ) : (
              "Seu painel de mobilidade elétrica"
            )}
          </p>
        </div>

        <HubActions compact />
      </div>

      <HubSearch className="mt-2" />
    </header>
  );
}