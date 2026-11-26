import { useEffect, useState } from "react";
import { Link } from "@/components/app-router-link";
import { MapPin, Home } from "lucide-react";
import { HubActions } from "@/components/hub/hub-actions";
import { HubSearch } from "@/components/hub/hub-search";
import { useAuth } from "@/hooks/use-auth";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

/** Cabeçalho do Hub: saudação, busca global, notificações e perfil. */
export function HubTopbar({ city }: { city?: string | null }) {
  const { user } = useAuth();
  const [greet, setGreet] = useState("Bom dia");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setGreet(greeting());
    setHydrated(true);
  }, []);

  return (
    <header className="hidden lg:flex items-center justify-between gap-6 px-8 pt-7 pb-5">
      <div className="min-w-0">
        <div className="vc-display text-[26px] truncate">
          {greet}
          {user?.name ? `, ${user.name.split(" ")[0]}` : ""}
        </div>
        <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
          Seu painel de mobilidade elétrica
          {hydrated && city && (
            <>
              <span className="text-border">·</span>
              <MapPin className="h-3.5 w-3.5" /> {city}
            </>
          )}
        </p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <HubSearch className="w-72" />

        <div className="flex items-center gap-2 border-l border-border pl-3">
          <Link
            href="/"
            aria-label="Início"
            className="flex h-10 items-center gap-2 rounded-xl bg-surface px-3 text-sm font-semibold text-muted-foreground hover:text-primary transition-colors"
          >
            <Home className="h-4 w-4" />
            Início
          </Link>
          <HubActions />
        </div>
      </div>
    </header>
  );
}
