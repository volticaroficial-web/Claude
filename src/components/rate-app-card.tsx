/**
 * Cartão "Avaliar a VoltiCar" — visível apenas dentro do app nativo
 * (Android/iOS). No navegador não aparece, pois não há loja para avaliar.
 */
import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function RateAppCard() {
  const [native, setNative] = useState(false);

  useEffect(() => {
    let alive = true;
    import("@/lib/native/platform")
      .then(({ isNative }) => {
        if (alive) setNative(isNative());
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!native) return null;

  const rate = async () => {
    const { openStoreReview } = await import("@/lib/rate-nudge");
    await openStoreReview();
  };

  return (
    <Card>
      <CardContent className="p-4 flex items-start gap-3">
        <span className="h-10 w-10 shrink-0 grid place-items-center rounded-xl bg-primary/15 text-primary">
          <Star className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-sm">Gostou da VoltiCar?</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Sua avaliação na loja ajuda outros motoristas a encontrar o app.
          </p>
          <Button size="sm" variant="outline" className="mt-3" onClick={rate}>
            Avaliar o app
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
