import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Loader2, FileText, Shield, Tag, Zap, Wrench, AlertTriangle, DollarSign, Package,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/field-error";
import { useAddExpense, useUpdateExpense, type VehicleExpense, type VehicleExpenseCategory } from "@/hooks/use-garage";
import { toast } from "sonner";
import { format } from "date-fns";

const CATEGORIES: { id: VehicleExpenseCategory; label: string; icon: React.ReactNode; color: string }[] = [
  { id: "ipva", label: "IPVA", icon: <FileText className="w-4 h-4" />, color: "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100" },
  { id: "licenciamento", label: "Licenciamento", icon: <Shield className="w-4 h-4" />, color: "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100" },
  { id: "seguro", label: "Seguro", icon: <Shield className="w-4 h-4" />, color: "bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100" },
  { id: "multa", label: "Multa", icon: <AlertTriangle className="w-4 h-4" />, color: "bg-red-50 text-red-700 border-red-200 hover:bg-red-100" },
  { id: "recarga", label: "Recarga", icon: <Zap className="w-4 h-4" />, color: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100" },
  { id: "acessorio", label: "Acessório", icon: <Package className="w-4 h-4" />, color: "bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100" },
  { id: "manutencao", label: "Manutenção", icon: <Wrench className="w-4 h-4" />, color: "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100" },
  { id: "outro", label: "Outro", icon: <Tag className="w-4 h-4" />, color: "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100" },
];

interface Props {
  open: boolean;
  vehicleId: number;
  onClose: () => void;
  editing?: VehicleExpense;
}

function parseBrl(val: string): string {
  const digits = val.replace(/[^0-9]/g, "");
  if (!digits) return "";
  const n = parseInt(digits, 10) / 100;
  return n.toFixed(2);
}

function formatBrl(val: string): string {
  if (!val) return "";
  const n = parseFloat(val);
  if (isNaN(n)) return val;
  return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function AddExpenseModal({ open, vehicleId, onClose, editing }: Props) {
  const addExpense = useAddExpense();
  const updateExpense = useUpdateExpense();
  const isPending = addExpense.isPending || updateExpense.isPending;

  const [category, setCategory] = useState<VehicleExpenseCategory>(editing?.category ?? "manutencao");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [amountRaw, setAmountRaw] = useState(editing ? formatBrl(editing.amount) : "");
  const [expenseDate, setExpenseDate] = useState(
    editing?.expenseDate ?? format(new Date(), "yyyy-MM-dd")
  );
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleClose() {
    setCategory("manutencao");
    setDescription("");
    setAmountRaw("");
    setExpenseDate(format(new Date(), "yyyy-MM-dd"));
    setNotes("");
    setErrors({});
    onClose();
  }

  function handleAmountInput(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^0-9,]/g, "");
    setAmountRaw(raw);
    if (errors["amount"]) setErrors((prev) => { const n = { ...prev }; delete n["amount"]; return n; });
  }

  function handleAmountBlur() {
    const cleaned = amountRaw.replace(",", ".");
    const n = parseFloat(cleaned);
    if (!isNaN(n)) {
      setAmountRaw(formatBrl(n.toFixed(2)));
    }
  }

  async function handleSubmit() {
    const newErrors: Record<string, string> = {};
    if (!description.trim()) newErrors["description"] = "Informe uma descrição";
    if (!amountRaw.trim()) newErrors["amount"] = "Informe o valor";
    if (!expenseDate) newErrors["expenseDate"] = "Informe a data";

    const cleaned = amountRaw.replace(/\./g, "").replace(",", ".");
    const amountNum = parseFloat(cleaned);
    if (isNaN(amountNum) || amountNum <= 0) newErrors["amount"] = "Valor inválido";

    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }

    const payload = {
      vehicleId,
      category,
      description: description.trim(),
      amount: amountNum.toFixed(2),
      expenseDate,
      notes: notes.trim() || undefined,
    };

    try {
      if (editing) {
        await updateExpense.mutateAsync({ ...payload, expenseId: editing.id });
        toast.success("Gasto atualizado!");
      } else {
        await addExpense.mutateAsync(payload);
        toast.success("Gasto registrado!");
        import("@/lib/support-nudge").then((m) => m.maybeShowSupportNudge("expense_saved")).catch(() => {});
      }
      handleClose();
    } catch (e: any) {
      toast.error(e.message ?? "Erro ao salvar gasto");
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
          {/* Header */}
          <div className="flex items-center justify-between p-6 pb-4 border-b border-gray-800 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-orange-500/10 rounded-xl flex items-center justify-center">
                <DollarSign className="w-4 h-4 text-orange-400" />
              </div>
              <h2 className="text-white font-bold">{editing ? "Editar gasto" : "Registrar gasto"}</h2>
            </div>
            <button onClick={handleClose} className="p-2 rounded-xl hover:bg-gray-800 text-gray-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-y-auto flex-1 min-h-0">
            <div className="p-6 space-y-5">
              {/* Category selector */}
              <div>
                <Label className="text-gray-400 text-sm mb-2 block">Categoria</Label>
                <div className="grid grid-cols-4 gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                        category === cat.id
                          ? "bg-orange-500 border-orange-400 text-white shadow-md"
                          : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600 hover:text-gray-200"
                      }`}
                    >
                      {cat.icon}
                      <span className="leading-tight text-center">{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Description */}
              <div>
                <Label className="text-gray-400 text-sm">Descrição <span className="text-red-400">*</span></Label>
                <Input
                  placeholder="ex: IPVA 2026 parcela 1/3"
                  value={description}
                  onChange={(e) => { setDescription(e.target.value); if (errors["description"]) setErrors((p) => { const n = { ...p }; delete n["description"]; return n; }); }}
                  className={`bg-gray-800 text-white mt-1 ${errors["description"] ? "border-red-500" : "border-gray-700"}`}
                />
                <FieldError error={errors["description"]} />
              </div>

              {/* Amount + Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-gray-400 text-sm">Valor (R$) <span className="text-red-400">*</span></Label>
                  <Input
                    placeholder="0,00"
                    value={amountRaw}
                    onChange={handleAmountInput}
                    onBlur={handleAmountBlur}
                    className={`bg-gray-800 text-white mt-1 ${errors["amount"] ? "border-red-500" : "border-gray-700"}`}
                  />
                  <FieldError error={errors["amount"]} />
                </div>
                <div>
                  <Label className="text-gray-400 text-sm">Data <span className="text-red-400">*</span></Label>
                  <Input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => { setExpenseDate(e.target.value); if (errors["expenseDate"]) setErrors((p) => { const n = { ...p }; delete n["expenseDate"]; return n; }); }}
                    className={`bg-gray-800 text-white mt-1 ${errors["expenseDate"] ? "border-red-500" : "border-gray-700"}`}
                  />
                  <FieldError error={errors["expenseDate"]} />
                </div>
              </div>

              {/* Notes */}
              <div>
                <Label className="text-gray-400 text-sm">Observações (opcional)</Label>
                <Input
                  placeholder="Detalhes adicionais..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="bg-gray-800 border-gray-700 text-white mt-1"
                />
              </div>
            </div>
          </div>

          {/* Footer fixo */}
          <div className="px-6 py-4 border-t border-gray-800 bg-gray-900 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              onClick={handleSubmit}
              disabled={isPending}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white gap-2"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <DollarSign className="w-4 h-4" />}
              {editing ? "Salvar alterações" : "Registrar gasto"}
            </Button>
          </div>

        </motion.div>
      </div>
    </AnimatePresence>
  );
}
