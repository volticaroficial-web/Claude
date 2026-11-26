import { useState } from "react";
import { useLocation } from "wouter";
import { Activity, ChevronRight } from "lucide-react";
import { useObdAccess } from "@/hooks/use-obd-access";
import { ObdComingSoon } from "@/components/obd-coming-soon";

/**
 * Card compacto promocional da VoltiCar OBD2 na home.
 * Mantém o mesmo padrão de tamanho dos outros cards da página.
 */
export function HomeObdPromo() {
  const [, navigate] = useLocation();
  const { allowed } = useObdAccess();
  const [open, setOpen] = useState(false);

  const goToGarage = () => navigate("/garagem");

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (allowed) goToGarage();
    else setOpen(true);
  };

  return (
    <section className="container mx-auto px-4 mt-8">
      <button type="button" onClick={onClick} className="block w-full text-left group">
        <div
          className="relative overflow-hidden rounded-2xl p-4 flex items-center gap-3 cursor-pointer transition-all active:scale-[.99]"
          style={{
            background: "linear-gradient(135deg, #052e16 0%, #064e3b 100%)",
            border: "1px solid rgba(34,197,94,.4)",
          }}
        >
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: "#22c55e", color: "#041008" }}
          >
            <Activity className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span
                className="px-1.5 py-0.5 rounded-full text-[9px] font-black tracking-wider"
                style={{ background: "#22c55e", color: "#041008" }}
              >
                NOVO
              </span>
              <p className="text-white text-sm md:text-base font-bold">VoltiCar OBD2</p>
            </div>
            <p className="text-emerald-100/75 text-xs md:text-sm leading-snug">
              Conecte um dongle OBD2 e tenha diagnóstico ao vivo, laudo IA dos códigos e alertas no celular.
            </p>
          </div>
          <ChevronRight
            className="w-5 h-5 shrink-0 group-hover:translate-x-0.5 transition-transform"
            style={{ color: "#22c55e" }}
          />
        </div>
      </button>
      <ObdComingSoon
        open={open}
        onClose={() => setOpen(false)}
        onContinue={() => {
          setOpen(false);
          goToGarage();
        }}
      />
    </section>
  );
}
