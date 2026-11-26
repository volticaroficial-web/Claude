import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Battery, BadgeCheck, Radar, Hash, ShieldQuestion, Wand2,
  ChevronRight, AlertCircle, Sparkles, RotateCcw,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  autoDetectManufacturer, clearDetectionCache, setManualBrand,
  type DetectionHints,
} from "@/lib/obd/detect-manufacturer";
import {
  BRAND_LIST, BRAND_PROTOCOLS, type DetectionResult,
} from "@/lib/obd/manufacturer-protocols";

type Props = {
  vehicleId: number;
  brandText?: string | null;
  modelText?: string | null;
  avgVoltage?: number | null;
  fallbackSohPercent?: number | null;
  onSohChange?: (soh: number | null, isReal: boolean) => void;
};

const SOURCE_META: Record<DetectionResult["source"], { label: string; icon: typeof BadgeCheck; color: string }> = {
  garage:    { label: "Cadastro",  icon: BadgeCheck,    color: "#22c55e" },
  vin:       { label: "Chassi",    icon: Hash,          color: "#22d3ee" },
  polling:   { label: "Sondagem",  icon: Radar,         color: "#a855f7" },
  manual:    { label: "Manual",    icon: Wand2,         color: "#f59e0b" },
  estimated: { label: "Estimado",  icon: ShieldQuestion,color: "#ef4444" },
};

function confidenceColor(pct: number) {
  if (pct >= 80) return "#22c55e";
  if (pct >= 60) return "#22d3ee";
  if (pct >= 40) return "#f59e0b";
  return "#ef4444";
}

function sohTone(pct: number | null) {
  if (pct == null) return { color: "#94a3b8", label: "—" };
  if (pct >= 90) return { color: "#22c55e", label: "Excelente" };
  if (pct >= 80) return { color: "#84cc16", label: "Boa" };
  if (pct >= 70) return { color: "#f59e0b", label: "Desgaste moderado" };
  return { color: "#ef4444", label: "Degradada" };
}

export function SohDetectionCard(props: Props) {
  const { vehicleId, brandText, modelText, avgVoltage, fallbackSohPercent, onSohChange } = props;
  const [det, setDet] = useState<DetectionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const hints: DetectionHints = { vehicleId, brandText, modelText, avgVoltage, fallbackSohPercent };

  useEffect(() => {
    let cancel = false;
    autoDetectManufacturer(hints, null).then((r) => {
      if (!cancel) {
        setDet(r);
        onSohChange?.(r.sohPercent, r.isRealSoh);
      }
    });
    return () => { cancel = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleId, brandText, modelText, avgVoltage, fallbackSohPercent]);

  const handleRedetect = async () => {
    setBusy(true);
    clearDetectionCache(vehicleId);
    try {
      const r = await autoDetectManufacturer(hints, null);
      setDet(r);
      onSohChange?.(r.sohPercent, r.isRealSoh);
    } finally { setBusy(false); }
  };

  const handlePickBrand = (brandKey: string) => {
    const r = setManualBrand(vehicleId, brandKey as Parameters<typeof setManualBrand>[1], hints);
    setDet(r);
    onSohChange?.(r.sohPercent, r.isRealSoh);
    setPickerOpen(false);
  };

  if (!det) {
    return (
      <div className="obd-neon-panel rounded-[28px] p-4 animate-pulse">
        <div className="h-20" />
      </div>
    );
  }

  const SourceIcon = SOURCE_META[det.source].icon;
  const sourceColor = SOURCE_META[det.source].color;
  const confColor = confidenceColor(det.sohConfidence);
  const tone = sohTone(det.sohPercent);
  const sohText = det.sohPercent != null ? `${Math.round(det.sohPercent)}%` : "—";

  return (
    <>
      <motion.div
        layout
        className="obd-neon-panel rounded-[28px] p-4 space-y-3"
        style={{ borderColor: `${confColor}55`, boxShadow: `0 0 30px -10px ${confColor}66` }}
      >
        {/* Header — marca + fonte */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: `${tone.color}1f`, border: `1px solid ${tone.color}60` }}
            >
              <Battery className="w-6 h-6" style={{ color: tone.color }} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.22em] font-black" style={{ color: "var(--obd-fg-muted)" }}>
                Saúde da bateria
              </p>
              <p className="text-[15px] font-black truncate" style={{ color: "var(--obd-fg)" }}>
                {det.brandLabel}{det.model ? ` · ${det.model}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider"
              style={{ background: `${sourceColor}1c`, color: sourceColor, border: `1px solid ${sourceColor}50` }}
            >
              <SourceIcon className="w-3 h-3" />
              {SOURCE_META[det.source].label}
            </span>
          </div>
        </div>

        {/* SoH grande + estado + confiança */}
        <div className="flex items-end justify-between gap-3 pt-1">
          <div>
            <p
              className="text-[44px] leading-none font-black tabular-nums"
              style={{ color: tone.color, textShadow: `0 0 18px ${tone.color}66` }}
            >
              {sohText}
            </p>
            <p className="text-[11px] font-bold mt-1" style={{ color: tone.color }}>
              {tone.label}
              {det.isRealSoh ? (
                <span className="ml-2 inline-flex items-center gap-1 text-[10px]" style={{ color: "#22c55e" }}>
                  <Sparkles className="w-3 h-3" /> Leitura real BMS
                </span>
              ) : (
                <span className="ml-2 inline-flex items-center gap-1 text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>
                  Estimado
                </span>
              )}
            </p>
          </div>

          {/* Confidence ring */}
          <div className="text-right">
            <p className="text-[9px] uppercase tracking-widest font-black" style={{ color: "var(--obd-fg-muted)" }}>
              Confiança
            </p>
            <div className="flex items-center gap-1 mt-1">
              {Array.from({ length: 5 }).map((_, i) => {
                const filled = i < Math.round(det.sohConfidence / 20);
                return (
                  <span
                    key={i}
                    className="w-2.5 h-2.5 rounded-full"
                    style={{
                      background: filled ? confColor : "transparent",
                      border: `1px solid ${filled ? confColor : "var(--obd-border)"}`,
                      boxShadow: filled ? `0 0 6px ${confColor}` : "none",
                    }}
                  />
                );
              })}
            </div>
            <p className="text-[11px] font-black tabular-nums mt-1" style={{ color: confColor }}>
              {det.sohConfidence}%
            </p>
          </div>
        </div>

        {/* Atalhos: Detalhes / Detectar / Alterar */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setDetailsOpen(true)}
            className="rounded-xl py-2 px-2 text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition"
            style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)", color: "var(--obd-fg)" }}
          >
            <AlertCircle className="w-3.5 h-3.5" /> Detalhes
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleRedetect}
            className="rounded-xl py-2 px-2 text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition disabled:opacity-50"
            style={{ background: "rgba(34,197,94,.14)", border: "1px solid #22c55e60", color: "#22c55e" }}
          >
            <RotateCcw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} /> {busy ? "..." : "Detectar"}
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="rounded-xl py-2 px-2 text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition"
            style={{ background: "rgba(245,158,11,.14)", border: "1px solid #f59e0b60", color: "#f59e0b" }}
          >
            <Wand2 className="w-3.5 h-3.5" /> Alterar
          </button>
        </div>
      </motion.div>

      {/* Modal de detalhes */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Battery className="w-5 h-5" /> Como medimos a saúde da bateria
            </DialogTitle>
            <DialogDescription>
              Transparência sobre origem, confiança e limites da leitura atual.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <Row label="Marca identificada" value={det.brandLabel} />
            <Row label="Fonte" value={`${SOURCE_META[det.source].label} — ${det.note}`} />
            <Row label="Tipo de leitura" value={det.isRealSoh ? "Real (BMS via UDS)" : "Estimada (12V / cache)"} />
            <Row label="Confiança do brand match" value={`${det.matchConfidence}%`} />
            <Row label="Confiança do SoH" value={`${det.sohConfidence}%`} />
            {det.vin && <Row label="Chassi (VIN)" value={det.vin} mono />}
            <div className="pt-2 border-t text-xs text-muted-foreground">
              {BRAND_PROTOCOLS[det.brand].notes}
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={() => setDetailsOpen(false)}>Fechar</Button>
            <Button size="sm" className="flex-1" onClick={() => { setDetailsOpen(false); setPickerOpen(true); }}>
              Alterar marca <ChevronRight className="w-3 h-3" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de seleção manual */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Wand2 className="w-5 h-5" /> Selecionar marca manualmente</DialogTitle>
            <DialogDescription>
              Use quando a detecção automática estiver errada. Cor indica confiabilidade pública do protocolo.
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto -mx-2 px-2">
            <div className="grid grid-cols-2 gap-2 py-2">
              {BRAND_LIST.map((b) => {
                const isCurrent = b.key === det.brand;
                const c = confidenceColor(b.reliability);
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => handlePickBrand(b.key)}
                    className="rounded-xl p-3 text-left transition active:scale-95"
                    style={{
                      background: isCurrent ? `${c}15` : "var(--obd-surface, hsl(var(--muted)))",
                      border: `1px solid ${isCurrent ? c : "var(--obd-border, hsl(var(--border)))"}`,
                    }}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-bold text-sm truncate">{b.label}</p>
                      {isCurrent && <BadgeCheck className="w-4 h-4 shrink-0" style={{ color: c }} />}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: c }} />
                      <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: c }}>
                        {b.reliability >= 80 ? "Alta" : b.reliability >= 60 ? "Média" : b.reliability >= 40 ? "Baixa" : "Estimativa"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between items-start gap-3">
      <span className="text-xs uppercase tracking-wider text-muted-foreground shrink-0">{label}</span>
      <span className={`text-sm font-medium text-right ${mono ? "font-mono text-xs" : ""}`}>{value}</span>
    </div>
  );
}
