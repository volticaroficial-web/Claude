import { useState, useMemo, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, ChevronRight, ChevronLeft, Car, Check, Loader2,
  RotateCcw, Calendar, Search, ArrowRight, AlertCircle, MapPin
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VehicleColorSelect } from "@/components/vehicle-color-select";
import { YearQuickSelect } from "@/components/year-quick-select";
import { FieldError } from "@/components/field-error";
import { FipeCatalogChip } from "@/components/fipe-catalog-chip";
import {
  useBrands, useModelsByBrand, useVersionsByModel, useAddVehicle, useAddVehicleFromPlate,
  usePlateLookup,
  type VehicleBrand, type VehicleModel, type VehicleVersion, type PlateLookupResult,
} from "@/hooks/use-garage";
import { toast } from "sonner";
import { getPlateInfo, isValidBrazilPlate, normalizePlateForLookup } from "@/lib/plate-utils";

export interface AddVehiclePrefill {
  brand: string;
  model: string;
  year?: string | number;
  color?: string;
  plate?: string;
  nickname?: string;
  currentKm?: number | string;
}

interface Props { open: boolean; onClose: () => void; prefill?: AddVehiclePrefill | null; }

type Step = "plate" | "brand" | "model" | "version" | "details";

function vehicleTypeLabel(type: string) {
  if (type === "eletrico") return "⚡ Elétrico";
  if (type === "hibrido") return "🔋 Híbrido";
  if (type === "phev") return "🔌 Plug-in";
  return type;
}

function formatPlateInput(raw: string): string {
  const v = raw.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 7);
  if (v.length <= 3) return v;
  return `${v.slice(0, 3)}-${v.slice(3)}`;
}

function mapPlateColor(plateColor: string | undefined): string {
  if (!plateColor) return "";
  const map: Record<string, string> = {
    PRETO: "Preto", PRETA: "Preto",
    BRANCO: "Branco", BRANCA: "Branco",
    PRATA: "Prata", "PRATA/CINZA": "Prata",
    CINZA: "Cinza", "CINZA ESCURO": "Cinza", "CINZA CLARO": "Prata",
    AZUL: "Azul", "AZUL CLARO": "Azul", "AZUL ESCURO": "Azul",
    VERMELHO: "Vermelho", VERMELHA: "Vermelho",
    VERDE: "Verde",
    MARROM: "Marrom",
    BEGE: "Bege",
    AMARELO: "Amarelo", AMARELA: "Amarelo",
    LARANJA: "Laranja",
    DOURADO: "Dourado", DOURADA: "Dourado",
    VINHO: "Vinho",
  };
  return map[plateColor.toUpperCase().trim()] ?? "";
}

export function AddVehicleModal({ open, onClose, prefill }: Props) {
  const [step, setStep] = useState<Step>("plate");
  const [plateInput, setPlateInput] = useState("");
  const [plateResult, setPlateResult] = useState<PlateLookupResult | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<VehicleBrand | null>(null);
  const [selectedModel, setSelectedModel] = useState<VehicleModel | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<VehicleVersion | null>(null);
  const [color, setColor] = useState("");
  const [currentKm, setCurrentKm] = useState("");
  const [purchaseYear, setPurchaseYear] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [nickname, setNickname] = useState("");
  const [isManual, setIsManual] = useState(false);
  const [plateFailed, setPlateFailed] = useState(false);
  const [brandSearch, setBrandSearch] = useState("");
  const [modelSearch, setModelSearch] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: brands, isLoading: brandsLoading } = useBrands();
  const { data: models, isLoading: modelsLoading } = useModelsByBrand(selectedBrand?.id ?? null);
  const { data: versions, isLoading: versionsLoading } = useVersionsByModel(selectedModel?.id ?? null);
  const addVehicle = useAddVehicle();
  const addVehicleFromPlate = useAddVehicleFromPlate();
  const plateLookup = usePlateLookup();
  const autoSearchedPlateRef = useRef<string | null>(null);




  const vehicleManufactureYear: number | undefined = plateResult?.year
    ? Number(plateResult.year)
    : (selectedVersion?.year ? Number(selectedVersion.year) : undefined);

  const filteredBrands = useMemo(
    () => brands?.filter((b) => b.name.toLowerCase().includes(brandSearch.toLowerCase())) ?? [],
    [brands, brandSearch]
  );
  const filteredModels = useMemo(
    () => models?.filter((m) => m.name.toLowerCase().includes(modelSearch.toLowerCase())) ?? [],
    [models, modelSearch]
  );

  function reset() {
    setStep("plate");
    setPlateInput("");
    setPlateResult(null);
    setSelectedBrand(null);
    setSelectedModel(null);
    setSelectedVersion(null);
    setColor("");
    setCurrentKm("");
    setPurchaseYear("");
    setLicensePlate("");
    setNickname("");
    setIsManual(false);
    setPlateFailed(false);
    setBrandSearch("");
    setModelSearch("");
    setErrors({});
  }

  function handleClose() { reset(); onClose(); }

  function clearError(field: string) {
    setErrors((e) => { const n = { ...e }; delete n[field]; return n; });
  }

  function goManual() {
    const clean = plateInput.replace(/[^A-Z0-9]/gi, "").toUpperCase();
    if (clean && !licensePlate) setLicensePlate(clean);
    setIsManual(true);
    setStep("brand");
  }

  async function handleConfirmPlate() {
    const clean = normalizePlateForLookup(plateInput);
    if (!isValidBrazilPlate(clean)) { toast.error("Digite uma placa válida: AAA0000 ou AAA0A00"); return; }
    setPlateInput(formatPlateInput(clean));
    setLicensePlate(clean);
    setPlateFailed(false);
    try {
      const result = await plateLookup.mutateAsync(clean);
      const resolvedPlate = normalizePlateForLookup(result.plate || clean);
      if (result.isElectricOrHybrid === false) {
        toast.warning(
          `${result.brand} ${result.model} não é elétrico nem híbrido. A VoltiCar é voltada para EV/híbridos, mas você pode prosseguir com o cadastro.`,
          { duration: 6000 }
        );
      }
      setPlateResult(result);
      setLicensePlate(resolvedPlate);
      setPlateInput(formatPlateInput(resolvedPlate));
      const mapped = mapPlateColor(result.color || undefined);
      if (mapped && !color) setColor(mapped);
      if ((result.year || result.yearManufacture) && !purchaseYear) setPurchaseYear(String(result.year || result.yearManufacture));
      setIsManual(false);
      setStep("details");
    } catch (e: any) {
      setPlateFailed(true);
      toast.error(e?.message || "Placa não encontrada. Cadastre manualmente.");
    }
  }

  // Auto-busca: dispara a consulta assim que o usuário terminar de digitar uma placa válida.
  useEffect(() => {
    if (step !== "plate") return;
    const clean = normalizePlateForLookup(plateInput);
    if (!isValidBrazilPlate(clean)) {
      if (!clean) autoSearchedPlateRef.current = null;
      return;
    }
    if (plateLookup.isPending) return;
    if (plateResult && normalizePlateForLookup(plateResult.plate || "") === clean) return;
    if (autoSearchedPlateRef.current === clean) return;
    const t = setTimeout(() => {
      autoSearchedPlateRef.current = clean;
      handleConfirmPlate();
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plateInput, step]);



  function goBack() {
    if (step === "brand") { setIsManual(false); setStep("plate"); }
    else if (step === "model") { setStep("brand"); }
    else if (step === "version") { setStep("model"); }
    else if (step === "details") {
      if (plateResult && !isManual) setStep("plate");
      else setStep("version");
    }
  }

  async function handleSubmit() {
    const errs: Record<string, string> = {};
    if (!color) errs.color = "Selecione a cor do veículo";
    if (!purchaseYear) errs.purchaseYear = "Selecione o ano de compra";
    else if (!/^\d{4}$/.test(purchaseYear) || Number(purchaseYear) < 1980 || Number(purchaseYear) > 2030)
      errs.purchaseYear = "Digite um ano válido (1980 a 2030)";
    if (!plateResult && !selectedVersion) errs.version = "Selecione a versão";
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    import("@/lib/permission-nudge").then(m => m.nudgePushPermission("register-vehicle")).catch(() => {});
    try {
      if (plateResult && !selectedVersion) {
        await addVehicleFromPlate.mutateAsync({
          licensePlate: licensePlate || undefined,
          brandText: plateResult.brand,
          modelText: plateResult.model,
          yearText: plateResult.year || undefined,
          color,
          currentKm: currentKm ? Number(currentKm) : 0,
          purchaseYear: Number(purchaseYear),
          nickname: nickname || undefined,
        });
      } else {
        await addVehicle.mutateAsync({
          versionId: selectedVersion!.id,
          nickname: nickname || undefined,
          color,
          licensePlate: licensePlate || undefined,
          currentKm: currentKm ? Number(currentKm) : 0,
          purchaseYear: Number(purchaseYear),
        });
      }
      toast.success("Veículo adicionado à sua garagem!");
      import("@/lib/support-nudge").then((m) => m.maybeShowSupportNudge("vehicle_added")).catch(() => {});
      try {
        const { sendEntityCreatedEmail } = await import("@/lib/notify.functions");
        await sendEntityCreatedEmail({
          data: {
            kind: "vehicle",
            title: `${plateResult?.brand || ""} ${plateResult?.model || selectedVersion?.name || ""}`.trim(),
            details: {
              Placa: licensePlate || "—",
              Ano: purchaseYear || "—",
              Cor: color || "—",
              KM: currentKm || "0",
            },
          },
        });
      } catch (e) { console.warn("notify email failed", e); }
      handleClose();
    } catch (e: any) {
      toast.error(e?.message || e?.error || "Erro ao adicionar veículo. Tente novamente.");
    }
  }


  const STEP_LABELS: Record<Step, string> = {
    plate: "Placa",
    brand: "Marca",
    model: "Modelo",
    version: "Versão",
    details: "Detalhes",
  };

  const allSteps: Step[] = plateResult && !isManual
    ? ["plate", "details"]
    : ["plate", "brand", "model", "version", "details"];

  const currentStepIdx = allSteps.indexOf(step);

  // Bloqueia scroll do fundo quando o modal está aberto (mobile)
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const updateViewportHeight = () => {
      const height = window.visualViewport?.height ?? window.innerHeight;
      document.documentElement.style.setProperty("--garage-modal-height", `${height}px`);
    };
    updateViewportHeight();
    window.visualViewport?.addEventListener("resize", updateViewportHeight);
    window.visualViewport?.addEventListener("scroll", updateViewportHeight);
    window.addEventListener("resize", updateViewportHeight);
    return () => {
      document.body.style.overflow = prev;
      document.documentElement.style.removeProperty("--garage-modal-height");
      window.visualViewport?.removeEventListener("resize", updateViewportHeight);
      window.visualViewport?.removeEventListener("scroll", updateViewportHeight);
      window.removeEventListener("resize", updateViewportHeight);
    };
  }, [open]);

  // Prefill from external listing: jumps straight to "details" using the plate-flow submit path.
  useEffect(() => {
    if (!open || !prefill) return;
    const brand = (prefill.brand || "").trim();
    const model = (prefill.model || "").trim();
    if (!brand || !model) return;
    const year = prefill.year ? String(prefill.year) : "";
    setPlateResult({
      plate: prefill.plate || "",
      brand,
      model,
      year: year || undefined,
      color: prefill.color || undefined,
      isElectricOrHybrid: undefined,
    } as any);
    setIsManual(false);
    if (prefill.plate) {
      setLicensePlate(prefill.plate);
      setPlateInput(formatPlateInput(prefill.plate));
    }
    const mapped = mapPlateColor(prefill.color || undefined);
    if (mapped) setColor(mapped);
    else if (prefill.color) setColor(prefill.color);
    if (year) setPurchaseYear(year);
    if (prefill.nickname) setNickname(prefill.nickname);
    if (prefill.currentKm != null) setCurrentKm(String(prefill.currentKm));
    setStep("details");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, prefill]);

  if (!open) return null;

  const plateClean = plateInput.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  const normalizedPlate = normalizePlateForLookup(plateClean);
  const isValidPlate = isValidBrazilPlate(normalizedPlate);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ height: "var(--garage-modal-height, 100dvh)" }}>
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={handleClose}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        />

        {/* Modal */}
        <motion.div
          data-garage-modal
          initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 60 }}
          className="relative bg-gray-900 border border-gray-800 rounded-t-2xl sm:rounded-3xl w-full sm:max-w-lg flex flex-col overflow-hidden"
          style={{ maxHeight: "var(--garage-modal-height, 100dvh)", height: "min(var(--garage-modal-height, 100dvh), 760px)" }}
        >
          {/* Header */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6 sm:py-4 border-b border-gray-800 shrink-0">
            <div className="min-w-0">
              <h2 className="text-white font-bold text-base sm:text-lg truncate">Adicionar veículo</h2>
              <div className="flex gap-1 mt-2">
                {allSteps.map((s, i) => (
                  <div
                    key={s}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      i <= currentStepIdx ? "bg-blue-500" : "bg-gray-700"
                    } ${i === currentStepIdx ? "w-8" : "w-3"}`}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-gray-500 text-xs whitespace-nowrap">{STEP_LABELS[step]}</span>
              <button onClick={handleClose} className="p-2 rounded-xl hover:bg-gray-800 text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Content — scrollable */}
          <div
            data-garage-modal-content
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
            style={{ WebkitOverflowScrolling: "touch", paddingBottom: "calc(env(safe-area-inset-bottom) + 20px)" }}
          >

            {/* ── STEP: PLATE ──────────────────────────────────── */}
            {step === "plate" && (
              <div className="p-4 sm:p-6">
                {/* Mode chooser — duas formas igualmente visíveis */}
                <div className="grid grid-cols-2 gap-2 mb-4 p-1 bg-gray-800/60 rounded-2xl border border-gray-700">
                  <button
                    type="button"
                    onClick={() => { /* já está no fluxo de placa */ }}
                    className="px-2 py-2.5 rounded-xl bg-blue-500 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 min-w-0"
                  >
                    <Search className="w-4 h-4 shrink-0" /> <span className="truncate">Pela placa</span>
                  </button>
                  <button
                    type="button"
                    onClick={goManual}
                    className="px-2 py-2.5 rounded-xl text-gray-300 hover:bg-gray-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors min-w-0"
                  >
                    <Car className="w-4 h-4 shrink-0" /> <span className="truncate">Marca / Modelo</span>
                  </button>
                </div>

                <p className="text-gray-400 text-xs sm:text-sm mb-3 leading-relaxed">Digite a placa para buscar automaticamente as informações do veículo</p>

                <div className={`bg-gray-800/80 border-2 rounded-2xl p-3 sm:p-4 mb-4 transition-colors focus-within:border-blue-500/60 ${errors.plate ? "border-red-500/60" : "border-gray-700"}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-500/15 flex items-center justify-center shrink-0">
                      <Car className="w-5 h-5 text-blue-400" />
                    </div>
                    <input
                      placeholder="ABC-1234 ou ABC1D23"
                      value={plateInput}
                      onChange={(e) => { setPlateInput(formatPlateInput(e.target.value)); setPlateFailed(false); clearError("plate"); }}
                      onKeyDown={(e) => { if (e.key === "Enter" && isValidPlate) handleConfirmPlate(); }}
                      className="bg-transparent text-white text-lg sm:text-xl font-bold tracking-widest min-w-0 flex-1 outline-none placeholder:text-gray-600 placeholder:text-sm sm:placeholder:text-base placeholder:font-normal placeholder:tracking-normal"
                      maxLength={8}
                    />
                  </div>
                </div>

                {plateResult && (
                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 mb-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <Check className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="text-emerald-300 font-semibold">Veículo identificado!</p>
                        <p className="text-white font-bold text-base sm:text-lg mt-0.5 break-words">{plateResult.brand} {plateResult.model}</p>
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                          {plateResult.year && <span className="text-gray-400 text-xs">Ano {plateResult.year}</span>}
                          {plateResult.color && <span className="text-gray-400 text-xs">· {plateResult.color}</span>}
                          {plateResult.city && plateResult.state && (
                            <span className="text-gray-400 text-xs flex items-center gap-1"><MapPin className="w-3 h-3" />{plateResult.city}/{plateResult.state}</span>
                          )}
                        </div>
                        {plateResult.situation && plateResult.situation.toLowerCase() !== "sem restrição" && (
                          <div className="flex items-center gap-1.5 mt-2 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2 py-1">
                            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <p className="text-amber-300 text-xs">{plateResult.situation}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {plateFailed && (
                  <div className="rounded-2xl overflow-hidden mb-4 border border-red-500/20">
                    <div className="bg-red-500/10 px-4 pt-4 pb-3 flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-red-500/15 flex items-center justify-center shrink-0 mt-0.5">
                        <AlertCircle className="w-4 h-4 text-red-400" />
                      </div>
                      <div className="flex-1">
                        <p className="text-red-300 font-bold text-sm">Veículo não encontrado</p>
                        <p className="text-gray-400 text-xs mt-1 leading-relaxed">
                          Não conseguimos identificar a placa <span className="text-white font-mono font-semibold">{plateInput}</span> na base de dados.
                        </p>
                      </div>
                    </div>
                    <div className="bg-gray-800/60 px-4 py-3">
                      <p className="text-gray-500 text-xs">Use o botão acima "Marca / Modelo" para cadastrar manualmente</p>
                    </div>
                  </div>
                )}

                {isValidPlate && (() => {
                  const info = getPlateInfo(normalizedPlate);
                  if (!info) return null;
                  return (
                    <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-3 mb-4 grid grid-cols-1 min-[390px]:grid-cols-2 gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <RotateCcw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-gray-500 text-[10px] uppercase tracking-wide">Rodízio SP</p>
                          <p className="text-white text-xs font-medium leading-snug">{info.rotacaoDays}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-gray-500 text-[10px] uppercase tracking-wide">Licenciamento</p>
                          <p className="text-white text-xs font-medium">{info.licenciamentoMes}</p>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <p className="text-gray-600 text-xs text-center">🔒 Placa usada apenas para rodízio, licenciamento e registros</p>
              </div>
            )}

            {/* ── STEP: BRAND ──────────────────────────────────── */}
            {step === "brand" && (
              <div className="p-4 sm:p-6">
                <p className="text-gray-400 text-sm mb-3">Selecione a marca</p>
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    placeholder="Buscar marca..."
                    value={brandSearch}
                    onChange={(e) => setBrandSearch(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl py-2.5 pl-10 pr-4 text-white text-sm outline-none focus:border-blue-500/60 placeholder:text-gray-600"
                  />
                </div>
                {brandsLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 text-blue-400 animate-spin" /></div>
                ) : (
                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                    {filteredBrands.map((brand) => (
                      <button
                        key={brand.id}
                        type="button"
                        onClick={() => { setSelectedBrand(brand); setModelSearch(""); setStep("model"); }}
                        className="p-3 sm:p-4 bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-blue-500/50 rounded-xl text-left transition-all group min-w-0"
                      >
                        <p className="text-white font-medium group-hover:text-blue-300 truncate">{brand.name}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── STEP: MODEL ──────────────────────────────────── */}
            {step === "model" && (
              <div className="p-4 sm:p-6">
                <p className="text-gray-400 text-sm mb-3 break-words">
                  Modelos{selectedBrand && <strong className="text-blue-400"> {selectedBrand.name}</strong>}
                  {plateResult && <span className="text-emerald-400 ml-2 text-xs">(placa: {plateResult.model})</span>}
                </p>
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    placeholder="Buscar modelo..."
                    value={modelSearch}
                    onChange={(e) => setModelSearch(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl py-2.5 pl-10 pr-4 text-white text-sm outline-none focus:border-blue-500/60 placeholder:text-gray-600"
                  />
                </div>
                {modelsLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 text-blue-400 animate-spin" /></div>
                ) : (
                  <div className="space-y-2">
                    {filteredModels.map((model) => (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => { setSelectedModel(model); setStep("version"); }}
                        className="w-full p-3 sm:p-4 bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-blue-500/50 rounded-xl grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 transition-all group"
                      >
                        {model.imageUrl ? <img src={model.imageUrl} alt={model.name} className="w-12 h-9 sm:w-14 sm:h-10 object-cover rounded-lg shrink-0" /> : <div className="w-12 h-9 sm:w-14 sm:h-10 rounded-lg bg-gray-700/70 shrink-0" />}
                        <div className="text-left min-w-0">
                          <p className="text-white font-medium group-hover:text-blue-300 truncate">{model.name}</p>
                          <p className="text-gray-500 text-xs">{vehicleTypeLabel(model.type)}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-gray-600 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── STEP: VERSION ────────────────────────────────── */}
            {step === "version" && (
              <div className="p-4 sm:p-6">
                <div className="bg-gray-800/80 border border-gray-700 rounded-2xl p-3 sm:p-4 mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-blue-500/15 flex items-center justify-center shrink-0">
                      <Car className="w-4 h-4 text-blue-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-white font-bold text-sm truncate">{selectedBrand?.name} {selectedModel?.name || plateResult?.model}</p>
                      <p className="text-gray-400 text-xs">{selectedModel?.type ? vehicleTypeLabel(selectedModel.type) : ""}</p>
                    </div>
                  </div>
                </div>

                <p className="text-gray-400 text-sm mb-3">Selecione a versão exata</p>

                {versionsLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 text-blue-400 animate-spin" /></div>
                ) : (
                  <div className="space-y-2">
                    {versions?.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => { setSelectedVersion(v); clearError("version"); setStep("details"); }}
                        className={`w-full p-3 sm:p-4 bg-gray-800 hover:bg-gray-700 border rounded-xl text-left transition-all group ${
                          selectedVersion?.id === v.id ? "border-blue-500" : "border-gray-700 hover:border-blue-500/50"
                        }`}
                      >
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                          <div className="min-w-0">
                            <p className="text-white font-medium group-hover:text-blue-300 break-words">{v.year} · {v.name}</p>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1">
                              {v.batteryKwh && <span className="text-gray-500 text-xs">🔋 {v.batteryKwh} kWh</span>}
                              {v.rangeKm && <span className="text-gray-500 text-xs">📍 {v.rangeKm} km</span>}
                              {v.motorHp && <span className="text-gray-500 text-xs">⚡ {v.motorHp} cv</span>}
                            </div>
                            <div className="mt-1.5">
                              <FipeCatalogChip
                                brand={selectedBrand?.name}
                                model={selectedModel?.name}
                                year={v.year}
                                type={selectedModel?.type}
                                version={v.name}
                              />
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-gray-600 shrink-0" />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                <FieldError error={errors.version} />
              </div>
            )}

            {/* ── STEP: DETAILS — tudo junto ───────────────────── */}
            {step === "details" && (
              <div className="p-4 sm:p-6">
                {/* Resumo do veículo */}
                {plateResult && !selectedVersion ? (
                  <div className="bg-emerald-900/30 border border-emerald-700/40 rounded-2xl p-3 sm:p-4 mb-4">
                    <p className="text-emerald-400 text-[10px] uppercase tracking-wide sm:tracking-widest font-semibold mb-2">✓ Veículo identificado pela placa</p>
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
                        <Car className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-white font-bold text-sm break-words">{plateResult.brand} {plateResult.model}</p>
                        <p className="text-emerald-300 text-xs mt-0.5">
                          {plateResult.year && `${plateResult.year} · `}Placa {licensePlate}
                        </p>
                        <div className="grid grid-cols-1 min-[390px]:grid-cols-2 gap-x-3 gap-y-1.5 mt-3 text-xs">
                          {plateResult.color && <p className="text-gray-300 break-words"><span className="text-gray-500">Cor:</span> {plateResult.color}</p>}
                          {plateResult.fuel && <p className="text-gray-300 break-words"><span className="text-gray-500">Combustível:</span> {plateResult.fuel}</p>}
                          {plateResult.vehicleType && <p className="text-gray-300 break-words"><span className="text-gray-500">Tipo:</span> {plateResult.vehicleType}</p>}
                          {plateResult.city && <p className="text-gray-300 break-words"><span className="text-gray-500">Cidade:</span> {plateResult.city}{plateResult.state ? `/${plateResult.state}` : ""}</p>}
                          {plateResult.chassi && <p className="text-gray-300 min-[390px]:col-span-2 break-all"><span className="text-gray-500">Chassi:</span> {plateResult.chassi}</p>}
                        </div>
                        {plateResult.isElectricOrHybrid === false && (
                          <div className="flex items-start gap-2 mt-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-2.5 sm:p-3">
                            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                            <p className="text-amber-200 text-xs leading-relaxed">Este veículo não foi identificado como elétrico ou híbrido, mas o cadastro pode ser concluído.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-gray-800/80 border border-gray-700 rounded-2xl p-3 sm:p-4 mb-4">
                    <p className="text-gray-500 text-[10px] uppercase tracking-widest font-semibold mb-2">Veículo selecionado</p>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-blue-500/15 flex items-center justify-center shrink-0">
                        <Car className="w-4 h-4 text-blue-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-white font-bold text-sm truncate">{selectedBrand?.name} {selectedModel?.name}</p>
                        <p className="text-blue-300 text-xs mt-0.5 break-words">{selectedVersion?.year} · {selectedVersion?.name}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  {/* COR */}
                  <div>
                    <Label className="text-gray-300 text-sm font-semibold">
                      Cor do veículo <span className="text-red-400">*</span>
                    </Label>
                    <div className={`mt-2 p-2.5 sm:p-3 rounded-xl border ${errors.color ? "border-red-500" : "border-gray-700"}`}>
                      <VehicleColorSelect
                        value={color}
                        onChange={(c) => { setColor(c); clearError("color"); }}
                      />
                    </div>
                    <FieldError error={errors.color} />
                  </div>

                  {/* KM e PLACA */}
                  <div className="grid grid-cols-1 min-[390px]:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-gray-300 text-sm font-semibold">
                        Quilometragem <span className="text-gray-500 text-xs font-normal block min-[390px]:inline">(opcional)</span>
                      </Label>
                      <Input
                        placeholder="ex: 15000"
                        type="number"
                        inputMode="numeric"
                        value={currentKm}
                        onChange={(e) => { setCurrentKm(e.target.value); clearError("currentKm"); }}
                        className={`mt-1 bg-gray-800 text-white h-10 ${errors.currentKm ? "border-red-500" : "border-gray-700"}`}
                      />
                      <FieldError error={errors.currentKm} />
                    </div>
                    <div>
                      <Label className="text-gray-300 text-sm font-semibold">Placa</Label>
                      <Input
                        placeholder="ABC1D23"
                        value={licensePlate}
                        onChange={(e) => setLicensePlate(e.target.value.toUpperCase())}
                        className="mt-1 bg-gray-800 border-gray-700 text-white h-10 uppercase tracking-wider"
                        maxLength={8}
                      />
                    </div>
                  </div>

                  {/* ANO DE COMPRA */}
                  <div>
                    <Label className="text-gray-300 text-sm font-semibold">
                      Ano de compra <span className="text-red-400">*</span>
                    </Label>
                    <div className="mt-2">
                      <YearQuickSelect
                        value={purchaseYear}
                        onChange={(y) => { setPurchaseYear(y); clearError("purchaseYear"); }}
                        error={errors.purchaseYear}
                        minYear={vehicleManufactureYear}
                      />
                    </div>
                  </div>

                  {/* APELIDO */}
                  <div>
                    <Label className="text-gray-300 text-sm font-semibold">Apelido (opcional)</Label>
                    <Input
                      placeholder="ex: Meu BYD"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      className="mt-1 bg-gray-800 border-gray-700 text-white h-10"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer fixo com ações principais sempre visíveis */}
          {step !== "plate" && (
            <div className="px-4 sm:px-6 py-3 border-t border-gray-800 shrink-0 bg-gray-900" style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
              <div className={step === "details" ? "grid grid-cols-[auto_minmax(0,1fr)] gap-3" : "grid grid-cols-1"}>
              <Button
                type="button"
                variant="outline"
                onClick={goBack}
                className="border-gray-700 text-gray-400 hover:bg-gray-800 gap-1 h-11 px-4 shrink-0 min-w-0"
              >
                <ChevronLeft className="w-4 h-4" /> Voltar
              </Button>
              {step === "details" && (
                <Button
                  type="button"
                  onClick={handleSubmit}
                  disabled={addVehicle.isPending || addVehicleFromPlate.isPending}
                  className="w-full bg-blue-500 hover:bg-blue-600 text-white gap-2 h-11 min-w-0"
                >
                  {(addVehicle.isPending || addVehicleFromPlate.isPending)
                    ? <><Loader2 className="w-4 h-4 animate-spin shrink-0" /> <span className="truncate">Salvando...</span></>
                    : <><Car className="w-4 h-4 shrink-0" /> <span className="truncate">Adicionar à garagem</span></>
                  }
                </Button>
              )}
              </div>
            </div>
          )}

          {/* Footer só para PLATE */}
          {step === "plate" && (
            <div className="px-4 sm:px-6 py-3 border-t border-gray-800 shrink-0 bg-gray-900 flex gap-3" style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
              <Button
                type="button"
                onClick={handleConfirmPlate}
                disabled={!isValidPlate || plateLookup.isPending}
                className="flex-1 bg-blue-500 hover:bg-blue-600 text-white gap-2 disabled:opacity-40 h-11 min-w-0"
              >
                {plateLookup.isPending
                  ? <><Loader2 className="w-4 h-4 animate-spin shrink-0" /> <span className="truncate">Buscando placa...</span></>
                  : <><Search className="w-4 h-4 shrink-0" /> <span className="truncate">Buscar placa</span></>}
              </Button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
