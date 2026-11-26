import { useState } from "react";
import { useLocation } from "wouter";
import { Activity, ChevronRight } from "lucide-react";
import { useObdAccess } from "@/hooks/use-obd-access";
import { ObdBuyAdapter } from "@/components/obd-buy-adapter";
import { ObdComingSoon } from "@/components/obd-coming-soon";

/**
 * Card compacto promocional da VoltiCar OBD2 no topo da garagem.
 * Mesmo padrão dos demais cards informativos da página.
 */
export function GarageObdPromo({ firstVehicleId }: { firstVehicleId?: number | null }) {
  const [, navigate] = useLocation();
  const { allowed } = useObdAccess();
  const [open, setOpen] = useState(false);

  const goToObd = () => {
    if (firstVehicleId) navigate(`/garagem/veiculo/${firstVehicleId}/obd`);
    else navigate(`/garagem`);
  };

  const onClick = () => {
    if (allowed) goToObd();
    else setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left rounded-2xl p-3 flex items-center gap-3 transition-all active:scale-[.99]"
        style={{
          background: "linear-gradient(135deg, #052e16 0%, #064e3b 100%)",
          border: "1px solid rgba(34,197,94,.4)",
        }}
      >
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: "#22c55e", color: "#041008" }}
        >
          <Activity className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="px-1.5 py-0.5 rounded-full text-[9px] font-black tracking-wider"
              style={{ background: "#22c55e", color: "#041008" }}
            >
              NOVO
            </span>
            <p className="text-white text-sm font-bold truncate">VoltiCar OBD2</p>
          </div>
          <p className="text-emerald-100/70 text-[11px] leading-snug truncate">
            Diagnóstico ao vivo, DTC com IA e alertas.
          </p>
        </div>
        <ChevronRight className="w-4 h-4 shrink-0" style={{ color: "#22c55e" }} />
      </button>
      <div className="mt-2 flex justify-end">
        <ObdBuyAdapter source="garagem" variant="button" />
      </div>

      <ObdComingSoon
        open={open}
        onClose={() => setOpen(false)}
        onContinue={() => {
          setOpen(false);
          goToObd();
        }}
      />
    </>
  );
}
