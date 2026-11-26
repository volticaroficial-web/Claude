import { FlaskConical, Loader2, Trash2, Zap } from "lucide-react";
import { useDemoState } from "@/lib/obd-demo-store";
import { Button } from "@/components/ui/button";

const DTC_OPTIONS = [
  "P0420", "P0171", "P0300", "P0128", "P0455", "P0301", "P0011", "P0507",
];

function Slider({
  label, value, min, max, step = 1, unit, onChange,
}: { label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex justify-between items-baseline mb-1">
        <span className="text-[11px] font-bold" style={{ color: "var(--obd-fg-muted)" }}>{label}</span>
        <span className="text-sm font-black" style={{ color: "#22c55e" }}>{value}{unit}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-emerald-500"
      />
    </div>
  );
}

export function DemoControlPanel({
  onSeed, onClear, demoBusy,
}: { onSeed: () => void; onClear: () => void; demoBusy: "seed" | "clear" | null }) {
  const [d, set] = useDemoState();

  const toggleDtc = (code: string) => {
    set({ dtcs: d.dtcs.includes(code) ? d.dtcs.filter((c) => c !== code) : [...d.dtcs, code] });
  };

  return (
    <div className="obd-neon-panel rounded-[28px] p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
          style={{ background: "#22c55e", color: "#041008", boxShadow: "0 0 18px rgba(34,197,94,.55)" }}>
          <FlaskConical className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <p className="text-base font-black">Modo Demo — Controle do Admin</p>
          <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>
            Simule valores em tempo real ou popule dados históricos para testar a UI.
          </p>
        </div>
      </div>

      {/* Toggle ao vivo */}
      <button
        type="button"
        onClick={() => set({ enabled: !d.enabled })}
        className="w-full flex items-center justify-between rounded-2xl p-3"
        style={{
          background: d.enabled ? "rgba(34,197,94,.15)" : "color-mix(in oklab, var(--obd-surface) 80%, transparent)",
          border: `1px solid ${d.enabled ? "#22c55e" : "var(--obd-border)"}`,
        }}
      >
        <span className="flex items-center gap-2 text-sm font-black">
          <Zap className="w-4 h-4" style={{ color: d.enabled ? "#22c55e" : "var(--obd-fg-muted)" }} />
          Demo ao vivo {d.enabled ? "ATIVO" : "OFF"}
        </span>
        <span className={`w-10 h-6 rounded-full relative transition ${d.enabled ? "bg-emerald-500" : "bg-zinc-700"}`}>
          <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${d.enabled ? "left-[18px]" : "left-0.5"}`} />
        </span>
      </button>

      {/* Sliders */}
      <div className="grid grid-cols-1 gap-3">
        <Slider label="RPM" value={d.rpm} min={600} max={7000} step={50} unit=" rpm" onChange={(v) => set({ rpm: v })} />
        <Slider label="Velocidade" value={d.speed} min={0} max={220} unit=" km/h" onChange={(v) => set({ speed: v })} />
        <Slider label="Temp. motor" value={d.coolantTemp} min={40} max={130} unit=" °C" onChange={(v) => set({ coolantTemp: v })} />
        <Slider label="Tensão bateria" value={d.voltage} min={10} max={15} step={0.1} unit=" V" onChange={(v) => set({ voltage: v })} />
        <Slider label="Carga motor" value={d.engineLoad} min={0} max={100} unit=" %" onChange={(v) => set({ engineLoad: v })} />
        <Slider label="Combustível" value={d.fuelLevel} min={0} max={100} unit=" %" onChange={(v) => set({ fuelLevel: v })} />
        <Slider label="Health score" value={d.healthScore} min={0} max={100} unit="/100" onChange={(v) => set({ healthScore: v })} />
      </div>

      {/* DTCs */}
      <div>
        <p className="text-[11px] font-bold mb-2" style={{ color: "var(--obd-fg-muted)" }}>Códigos DTC ativos</p>
        <div className="flex flex-wrap gap-1.5">
          {DTC_OPTIONS.map((c) => {
            const on = d.dtcs.includes(c);
            return (
              <button key={c} type="button" onClick={() => toggleDtc(c)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-black transition"
                style={{
                  background: on ? "rgba(239,68,68,.18)" : "color-mix(in oklab, var(--obd-surface) 80%, transparent)",
                  border: `1px solid ${on ? "#ef4444" : "var(--obd-border)"}`,
                  color: on ? "#ef4444" : "var(--obd-fg-muted)",
                }}>
                {c}
              </button>
            );
          })}
        </div>
      </div>

      {/* Histórico */}
      <div className="pt-3 border-t" style={{ borderColor: "var(--obd-border)" }}>
        <p className="text-[11px] font-bold mb-2" style={{ color: "var(--obd-fg-muted)" }}>Dados históricos (sessões, viagens, laudos)</p>
        <div className="flex gap-2">
          <Button size="sm" className="h-9 text-xs font-black flex-1" onClick={onSeed} disabled={demoBusy !== null}>
            {demoBusy === "seed" ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <FlaskConical className="w-3 h-3 mr-1" />}
            Popular dados
          </Button>
          <Button size="sm" variant="outline" className="h-9 text-xs" onClick={onClear} disabled={demoBusy !== null}>
            <Trash2 className="w-3 h-3 mr-1" /> Limpar
          </Button>
        </div>
      </div>
    </div>
  );
}
