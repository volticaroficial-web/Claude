import { Heart, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useIsIosApp } from "@/hooks/use-ios-app";

export function ApoiarBanner({ variant = "default" }: { variant?: "default" | "compact" }) {
  // App iOS: doações não podem ser oferecidas fora do IAP (App Store 3.1.1).
  const isIosApp = useIsIosApp();
  if (isIosApp) return null;

  if (variant === "compact") {
    return (
      <Link href="/apoiar" className="flex items-center justify-between gap-3 rounded-xl border bg-gradient-to-r from-rose-50 to-pink-50 hover:from-rose-100 hover:to-pink-100 px-4 py-3 transition-colors">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-rose-500 flex items-center justify-center shrink-0">
              <Heart className="w-4 h-4 text-white fill-white" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">Apoie a VoltiCar via PIX</div>
              <div className="text-xs text-slate-600 truncate">Ajude a manter o app gratuito</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-rose-600 shrink-0" />
      </Link>
    );
  }

  return (
    <Link href="/apoiar" className="block rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50 via-white to-pink-50 hover:shadow-md transition-shadow p-5">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-500 flex items-center justify-center shrink-0">
            <Heart className="w-6 h-6 text-white fill-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-slate-900">Curte a VoltiCar? Apoie via PIX</h3>
            <p className="text-sm text-slate-600">
              Doação voluntária — qualquer valor ajuda a manter servidor, mapa e OBD no ar.
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-rose-600 shrink-0" />
        </div>
    </Link>
  );
}
