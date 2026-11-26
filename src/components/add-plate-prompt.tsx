import { motion } from "framer-motion";
import { Shield, FileSearch, AlertTriangle, ArrowRight, Car } from "lucide-react";

interface Props {
  context?: "garage" | "central";
  onAddPlate?: () => void;
  variant?: "amber" | "green";
}

export function AddPlatePrompt({ context = "garage", onAddPlate }: Props) {
  const isCentral = context === "central";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden ${
        isCentral ? "p-5" : "p-4"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`shrink-0 rounded-xl bg-blue-100 flex items-center justify-center ${isCentral ? "w-11 h-11" : "w-9 h-9"}`}>
          <Shield className={`text-blue-600 ${isCentral ? "w-5 h-5" : "w-4 h-4"}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-slate-800 font-bold ${isCentral ? "text-sm" : "text-[13px]"} leading-snug`}>
            Adicione a placa e desbloqueie informações exclusivas
          </p>
          <p className={`text-slate-500 mt-0.5 leading-relaxed ${isCentral ? "text-xs" : "text-[11px]"}`}>
            Rodízio de SP · Licenciamento · Multas · Restrições · Leilão · Roubo/Furto
          </p>

          {/* Feature pills */}
          <div className={`flex flex-wrap gap-1.5 mt-2 ${isCentral ? "" : "hidden sm:flex"}`}>
            <span className="inline-flex items-center gap-1 text-[10px] text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-1.5 py-0.5 font-medium">
              <FileSearch className="w-3 h-3" /> Histórico completo
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] text-orange-700 bg-orange-50 border border-orange-200 rounded-md px-1.5 py-0.5 font-medium">
              <AlertTriangle className="w-3 h-3" /> Alertas de restrição
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-1.5 py-0.5 font-medium">
              <Car className="w-3 h-3" /> Consulta veicular
            </span>
          </div>

          {onAddPlate && (
            <button
              onClick={onAddPlate}
              className={`mt-3 inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors shadow-sm ${
                isCentral ? "px-3 py-2 text-sm" : "px-2.5 py-1.5 text-xs"
              }`}
            >
              Adicionar placa <ArrowRight className={`${isCentral ? "w-4 h-4" : "w-3 h-3"}`} />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
