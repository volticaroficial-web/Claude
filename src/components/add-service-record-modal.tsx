import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Wrench, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/field-error";
import { useAddServiceRecord } from "@/hooks/use-garage";
import { toast } from "sonner";
import { format } from "date-fns";

interface Props {
  open: boolean;
  vehicleId: number;
  currentKm: number;
  onClose: () => void;
}

export function AddServiceRecordModal({ open, vehicleId, currentKm, onClose }: Props) {
  const addRecord = useAddServiceRecord();
  const [form, setForm] = useState({
    title: "",
    description: "",
    kmAtService: String(currentKm),
    servicedAt: format(new Date(), "yyyy-MM-dd"),
    workshopName: "",
    cost: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleClose() {
    setForm({ title: "", description: "", kmAtService: String(currentKm), servicedAt: format(new Date(), "yyyy-MM-dd"), workshopName: "", cost: "" });
    setErrors({});
    onClose();
  }

  function clearError(field: string) {
    setErrors((e) => { const n = { ...e }; delete n[field]; return n; });
  }

  function update(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    clearError(key);
  }

  async function handleSubmit() {
    const newErrors: Record<string, string> = {};
    if (!form.title.trim()) newErrors["title"] = "Informe o título do serviço";
    if (!form.servicedAt.trim()) newErrors["servicedAt"] = "Informe a data do serviço";
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    try {
      await addRecord.mutateAsync({
        vehicleId,
        title: form.title,
        description: form.description || undefined,
        kmAtService: form.kmAtService ? Number(form.kmAtService) : undefined,
        servicedAt: form.servicedAt ? new Date(form.servicedAt).toISOString() : undefined,
        workshopName: form.workshopName || undefined,
        cost: form.cost || undefined,
      });
      toast.success("Serviço registrado!");
      import("@/lib/support-nudge").then((m) => m.maybeShowSupportNudge("service_saved")).catch(() => {});
      handleClose();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        />
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 60 }}
          className="relative bg-gray-900 border border-gray-800 rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md overflow-hidden max-h-[90vh] flex flex-col"
        >
          <div className="flex items-center justify-between p-6 pb-4 border-b border-gray-800 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-blue-500/10 rounded-xl flex items-center justify-center">
                <Wrench className="w-4 h-4 text-blue-400" />
              </div>
              <h2 className="text-white font-bold">Registrar serviço</h2>
            </div>
            <button onClick={handleClose} className="p-2 rounded-xl hover:bg-gray-800 text-gray-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-y-auto flex-1 min-h-0">
            <div className="p-6 space-y-4">
              <div>
                <Label className="text-gray-400 text-sm">Serviço realizado <span className="text-red-400">*</span></Label>
                <Input
                  placeholder="ex: Troca de fluido de freio"
                  value={form.title}
                  onChange={(e) => update("title", e.target.value)}
                  className={`bg-gray-800 text-white mt-1 ${errors["title"] ? "border-red-500" : "border-gray-700"}`}
                />
                <FieldError error={errors["title"]} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-gray-400 text-sm">Data <span className="text-red-400">*</span></Label>
                  <Input
                    type="date"
                    value={form.servicedAt}
                    onChange={(e) => update("servicedAt", e.target.value)}
                    className={`bg-gray-800 text-white mt-1 ${errors["servicedAt"] ? "border-red-500" : "border-gray-700"}`}
                  />
                  <FieldError error={errors["servicedAt"]} />
                </div>
                <div>
                  <Label className="text-gray-400 text-sm">Quilometragem</Label>
                  <Input
                    type="number"
                    value={form.kmAtService}
                    onChange={(e) => update("kmAtService", e.target.value)}
                    className="bg-gray-800 border-gray-700 text-white mt-1"
                  />
                </div>
              </div>
              <div>
                <Label className="text-gray-400 text-sm">Oficina (opcional)</Label>
                <Input
                  placeholder="Nome da oficina"
                  value={form.workshopName}
                  onChange={(e) => update("workshopName", e.target.value)}
                  className="bg-gray-800 border-gray-700 text-white mt-1"
                />
              </div>
              <div>
                <Label className="text-gray-400 text-sm">Custo (opcional)</Label>
                <Input
                  placeholder="ex: R$ 280,00"
                  value={form.cost}
                  onChange={(e) => update("cost", e.target.value)}
                  className="bg-gray-800 border-gray-700 text-white mt-1"
                />
              </div>
              <div>
                <Label className="text-gray-400 text-sm">Observações (opcional)</Label>
                <Input
                  placeholder="Detalhes adicionais"
                  value={form.description}
                  onChange={(e) => update("description", e.target.value)}
                  className="bg-gray-800 border-gray-700 text-white mt-1"
                />
              </div>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-gray-800 bg-gray-900 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              onClick={handleSubmit}
              disabled={addRecord.isPending}
              className="w-full bg-blue-500 hover:bg-blue-600 text-white gap-2"
            >
              {addRecord.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wrench className="w-4 h-4" />}
              Registrar serviço
            </Button>
          </div>

        </motion.div>
      </div>
    </AnimatePresence>
  );
}
