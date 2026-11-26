import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFipeBrands, useFipeModels, useFipeYears, useUpdateVehicle } from "@/hooks/use-garage";
import { Loader2, Check } from "lucide-react";
import { toast } from "sonner";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  vehicleId: number;
  initialBrandName?: string | null;
  initialModelName?: string | null;
  initialYear?: number | null;
};

function filterByName<T extends { nome: string }>(items: T[] | undefined, q: string): T[] {
  if (!items) return [];
  const s = q.trim().toLowerCase();
  if (!s) return items;
  return items.filter(i => i.nome.toLowerCase().includes(s));
}

export function FipeSelectorModal({ open, onOpenChange, vehicleId, initialBrandName, initialModelName, initialYear }: Props) {
  const [brandCode, setBrandCode] = useState<string | null>(null);
  const [modelCode, setModelCode] = useState<string | null>(null);
  const [yearCode, setYearCode] = useState<string | null>(null);
  const [brandQ, setBrandQ] = useState("");
  const [modelQ, setModelQ] = useState("");
  const [yearQ, setYearQ] = useState("");

  const brands = useFipeBrands(open);
  const models = useFipeModels(brandCode);
  const years = useFipeYears(brandCode, modelCode);
  const update = useUpdateVehicle();

  useEffect(() => {
    if (open) {
      setBrandQ(initialBrandName ?? "");
      setModelQ(initialModelName ?? "");
      setYearQ(initialYear ? String(initialYear) : "");
      setBrandCode(null);
      setModelCode(null);
      setYearCode(null);
    }
  }, [open, initialBrandName, initialModelName, initialYear]);

  const filteredBrands = useMemo(() => filterByName(brands.data, brandQ).slice(0, 50), [brands.data, brandQ]);
  const filteredModels = useMemo(() => filterByName(models.data, modelQ).slice(0, 60), [models.data, modelQ]);
  const filteredYears = useMemo(() => filterByName(years.data, yearQ).slice(0, 60), [years.data, yearQ]);

  async function save() {
    if (!brandCode || !modelCode || !yearCode) return;
    try {
      await update.mutateAsync({
        id: vehicleId,
        fipeBrandCode: brandCode,
        fipeModelCode: modelCode,
        fipeYearCode: yearCode,
      });
      toast.success("Referência FIPE salva. Valor exato carregado.");
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || "Falha ao salvar");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Ajustar valor FIPE</DialogTitle>
          <DialogDescription>
            Escolha a marca, modelo e ano exatos do seu veículo no catálogo oficial da FIPE. O valor passa a ser real e atualiza sozinho todo mês.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 -mx-6 px-6">
          {/* Marca */}
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1">1. Marca {brandCode && <Check className="inline w-3 h-3 text-green-600" />}</p>
            <Input value={brandQ} onChange={(e) => { setBrandQ(e.target.value); setBrandCode(null); setModelCode(null); setYearCode(null); }} placeholder="Buscar marca…" />
            {brands.isLoading && <div className="flex items-center gap-2 text-xs text-slate-500 mt-2"><Loader2 className="w-3 h-3 animate-spin" />Carregando marcas…</div>}
            {!brandCode && brandQ && (
              <div className="mt-1 border border-slate-200 rounded-md max-h-40 overflow-y-auto">
                {filteredBrands.map(b => (
                  <button key={b.codigo} type="button" onClick={() => { setBrandCode(b.codigo); setBrandQ(b.nome); }}
                    className="block w-full text-left px-3 py-1.5 text-sm hover:bg-slate-50">
                    {b.nome}
                  </button>
                ))}
                {!filteredBrands.length && !brands.isLoading && <p className="px-3 py-2 text-xs text-slate-400">Nenhuma marca</p>}
              </div>
            )}
          </div>

          {/* Modelo */}
          {brandCode && (
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1">2. Modelo {modelCode && <Check className="inline w-3 h-3 text-green-600" />}</p>
              <Input value={modelQ} onChange={(e) => { setModelQ(e.target.value); setModelCode(null); setYearCode(null); }} placeholder="Buscar modelo…" />
              {models.isLoading && <div className="flex items-center gap-2 text-xs text-slate-500 mt-2"><Loader2 className="w-3 h-3 animate-spin" />Carregando modelos…</div>}
              {!modelCode && (
                <div className="mt-1 border border-slate-200 rounded-md max-h-48 overflow-y-auto">
                  {filteredModels.map(m => (
                    <button key={m.codigo} type="button" onClick={() => { setModelCode(String(m.codigo)); setModelQ(m.nome); }}
                      className="block w-full text-left px-3 py-1.5 text-sm hover:bg-slate-50">
                      {m.nome}
                    </button>
                  ))}
                  {!filteredModels.length && !models.isLoading && <p className="px-3 py-2 text-xs text-slate-400">Nenhum modelo</p>}
                </div>
              )}
            </div>
          )}

          {/* Ano */}
          {modelCode && (
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1">3. Ano / Combustível {yearCode && <Check className="inline w-3 h-3 text-green-600" />}</p>
              <Input value={yearQ} onChange={(e) => { setYearQ(e.target.value); setYearCode(null); }} placeholder="Buscar ano…" />
              {years.isLoading && <div className="flex items-center gap-2 text-xs text-slate-500 mt-2"><Loader2 className="w-3 h-3 animate-spin" />Carregando anos…</div>}
              {!yearCode && (
                <div className="mt-1 border border-slate-200 rounded-md max-h-40 overflow-y-auto">
                  {filteredYears.map(y => (
                    <button key={y.codigo} type="button" onClick={() => { setYearCode(y.codigo); setYearQ(y.nome); }}
                      className="block w-full text-left px-3 py-1.5 text-sm hover:bg-slate-50">
                      {y.nome}
                    </button>
                  ))}
                  {!filteredYears.length && !years.isLoading && <p className="px-3 py-2 text-xs text-slate-400">Nenhum ano</p>}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-2 pt-3 border-t border-slate-200">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1">Cancelar</Button>
          <Button onClick={save} disabled={!brandCode || !modelCode || !yearCode || update.isPending} className="flex-1">
            {update.isPending && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
            Salvar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
