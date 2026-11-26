import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VehicleColorSelect } from "@/components/vehicle-color-select";
import { YearQuickSelect } from "@/components/year-quick-select";
import { FieldError } from "@/components/field-error";
import { useUpdateVehicle } from "@/hooks/use-garage";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onClose: () => void;
  vehicle: {
    id: number;
    nickname: string | null;
    color: string | null;
    licensePlate: string | null;
    currentKm: number | null;
    purchaseYear: number | null;
  };
}

export function EditVehicleModal({ open, onClose, vehicle }: Props) {
  const [nickname, setNickname] = useState(vehicle.nickname ?? "");
  const [color, setColor] = useState(vehicle.color ?? "");
  const [licensePlate, setLicensePlate] = useState(vehicle.licensePlate ?? "");
  const [currentKm, setCurrentKm] = useState(vehicle.currentKm ? String(vehicle.currentKm) : "");
  const [purchaseYear, setPurchaseYear] = useState(vehicle.purchaseYear ? String(vehicle.purchaseYear) : "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateVehicle = useUpdateVehicle();

  function clearError(field: string) {
    setErrors((e) => { const n = { ...e }; delete n[field]; return n; });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const newErrors: Record<string, string> = {};
    if (!color.trim()) newErrors["color"] = "Selecione a cor do veículo";
    if (!purchaseYear.trim()) newErrors["purchaseYear"] = "Selecione o ano de compra";
    else if (!/^\d{4}$/.test(purchaseYear.trim()) || Number(purchaseYear) < 1980 || Number(purchaseYear) > 2030)
      newErrors["purchaseYear"] = "Digite um ano válido (1980 a 2030)";
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    try {
      await updateVehicle.mutateAsync({
        id: vehicle.id,
        nickname: nickname || undefined,
        color: color || undefined,
        licensePlate: licensePlate || undefined,
        currentKm: currentKm ? Number(currentKm) : undefined,
        purchaseYear: purchaseYear ? Number(purchaseYear) : undefined,
      });
      toast.success("Veículo atualizado");
      onClose();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.2 }}
            className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-gray-900 dark:text-white font-semibold">Editar veículo</h3>
              <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <Label className="text-gray-500 dark:text-gray-400 text-xs font-medium">Apelido</Label>
                <Input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Ex: Meu BYD"
                  className="mt-1 bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600"
                />
              </div>

              <div>
                <Label className="text-gray-500 dark:text-gray-400 text-xs font-medium">Cor <span className="text-red-400">*</span></Label>
                <div className={`mt-2 rounded-xl border transition-colors ${errors["color"] ? "border-red-500/60 p-2" : "border-transparent"}`}>
                  <VehicleColorSelect value={color} onChange={(c) => { setColor(c); clearError("color"); }} />
                </div>
                <FieldError error={errors["color"]} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-gray-500 dark:text-gray-400 text-xs font-medium">Placa</Label>
                  <Input
                    value={licensePlate}
                    onChange={(e) => setLicensePlate(e.target.value.toUpperCase())}
                    placeholder="ABC1D23"
                    className="mt-1 uppercase tracking-wider bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600"
                    maxLength={8}
                  />
                </div>
                <div>
                  <Label className="text-gray-500 dark:text-gray-400 text-xs font-medium">Quilometragem</Label>
                  <Input
                    value={currentKm}
                    onChange={(e) => setCurrentKm(e.target.value.replace(/\D/g, ""))}
                    placeholder="Ex: 15000"
                    type="text"
                    inputMode="numeric"
                    className="mt-1 bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600"
                  />
                </div>
              </div>

              <div>
                <Label className="text-gray-500 dark:text-gray-400 text-xs font-medium">Ano de compra <span className="text-red-400">*</span></Label>
                <div className="mt-2">
                  <YearQuickSelect
                    value={purchaseYear}
                    onChange={(y) => { setPurchaseYear(y); clearError("purchaseYear"); }}
                    error={errors["purchaseYear"]}
                  />
                </div>
              </div>

              <Button type="submit" disabled={updateVehicle.isPending} className="w-full">
                {updateVehicle.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Salvando...</> : <><Save className="w-4 h-4 mr-2" /> Salvar alterações</>}
              </Button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
