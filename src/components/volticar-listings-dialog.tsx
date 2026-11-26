import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Car, ExternalLink } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { syncMyVolticarListings, type VolticarSyncResult } from "@/lib/volticar-sync.functions";
import { useLocation } from "@/components/app-router-link";

/**
 * Ao entrar pela primeira vez, procura no site da VoltiCar (pelo e-mail da
 * conta) anúncios de veículos já publicados e avisa o usuário.
 * Roda uma única vez por conta neste aparelho.
 */
export function VolticarListingsDialog() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const sync = useServerFn(syncMyVolticarListings);
  const [result, setResult] = useState<VolticarSyncResult | null>(null);
  const [open, setOpen] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);

  // Keep the automatic welcome notice pending while the user is planning a trip.
  useEffect(() => {
    const update = () => setPlannerOpen(Boolean(document.querySelector('[data-vc-trip-planner][data-state="open"]')));
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-state"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!user?.authUserId) return;
    const key = `volticar:sync-done:${user.authUserId}`;
    try {
      if (localStorage.getItem(key)) return;
    } catch {
      return;
    }
    let alive = true;
    (async () => {
      try {
        const r = (await sync({ data: {} } as never)) as VolticarSyncResult;
        try {
          localStorage.setItem(key, "1");
        } catch {
          /* storage indisponível */
        }
        if (!alive || !r?.ok || !r.count) return;
        setResult(r);
        setOpen(true);
      } catch {
        /* silencioso */
      }
    })();
    return () => {
      alive = false;
    };
  }, [user?.authUserId, sync]);

  if (!result?.count) return null;
  const n = result.count;

  return (
    <Dialog open={open && !plannerOpen} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Car className="h-5 w-5 text-primary" />
            {n === 1
              ? "Encontramos 1 veículo com o seu e-mail"
              : `Encontramos ${n} veículos com o seu e-mail`}
          </DialogTitle>
          <DialogDescription>
            {n === 1
              ? "Este anúncio do site da VoltiCar já está no seu painel para você acompanhar."
              : "Estes anúncios do site da VoltiCar já estão no seu painel para você acompanhar."}
          </DialogDescription>
        </DialogHeader>

        {!!result.items?.length && (
          <ul className="space-y-2 text-sm">
            {result.items.map((it) => (
              <li key={it.title} className="flex items-start gap-2 rounded-lg border p-2.5">
                <Car className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 font-medium">{it.title}</span>
                {it.permalink && (
                  <a
                    href={it.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 text-muted-foreground hover:text-primary"
                    aria-label="Abrir anúncio"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </li>
            ))}
            {n > result.items.length && (
              <li className="text-xs text-muted-foreground">
                e mais {n - result.items.length}…
              </li>
            )}
          </ul>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Agora não
          </Button>
          <Button
            onClick={() => {
              setOpen(false);
              navigate("/meu-painel?aba=veiculos");
            }}
          >
            Ver no meu painel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
