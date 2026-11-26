// Palco do veículo OBD·APP — layout fiel ao mockup mobile:
// • Carro real em vista lateral, centralizado, sem distração
// • 4 anéis de status grandes (2 à esquerda + 2 à direita) ao redor do carro
// • 4 hotspots verdes pulsantes sobre o carro com etiquetas conectadas por linha
// • Pílula "Conectado" no canto + status do powertrain
// • Suporte completo a tema escuro (padrão) e claro
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Flame, Battery, Fuel, Gauge, X, AlertTriangle, Wifi } from "lucide-react";
import obdDefaultVehicle from "@/assets/obd-default-vehicle.png";

export type StageHotspotKey = "engine" | "battery" | "fuel" | "wheels";

export type StageMetricLine = {
  label: string;
  value: string;
  tone?: "good" | "warn" | "bad" | "muted";
};

export type StageHotspotInfo = {
  key: StageHotspotKey;
  title: string;
  subtitle?: string;
  lines: StageMetricLine[];
};

type RingStat = {
  label: string;
  value: number;
  max: number;
  color: string;
  unit?: string;
  icon?: typeof Battery;
};

type Props = {
  vehicleName: string;
  plate: string;
  powertrainShort: string;
  imageUrl?: string | null;
  hotspots: Partial<Record<StageHotspotKey, StageHotspotInfo>>;
  rings?: RingStat[];
  dark?: boolean;
  connected?: boolean;
};

// Posições dos hotspots sobre a foto lateral do veículo (porcentagens)
const HOTSPOT_POS: Record<
  StageHotspotKey,
  { left: string; top: string; label: string; color: string; icon: typeof Flame; labelSide: "top" | "bottom" }
> = {
  engine:  { left: "22%", top: "58%", label: "MOTOR",   color: "#22c55e", icon: Flame,   labelSide: "top" },
  battery: { left: "50%", top: "78%", label: "BATERIA", color: "#22c55e", icon: Battery, labelSide: "bottom" },
  fuel:    { left: "78%", top: "55%", label: "TANQUE",  color: "#22c55e", icon: Fuel,    labelSide: "top" },
  wheels:  { left: "85%", top: "82%", label: "RODA",    color: "#22c55e", icon: Gauge,   labelSide: "bottom" },
};

const RING_ICONS: Record<string, typeof Battery> = {
  Bateria: Battery,
  "Comb.": Fuel,
  Combustível: Fuel,
  SoH: Battery,
  Saúde: Gauge,
  Temperatura: Flame,
};

export function VehicleStageFixed({
  vehicleName, plate, powertrainShort, imageUrl, hotspots, rings = [],
  dark = true, connected = true,
}: Props) {
  const [active, setActive] = useState<StageHotspotKey | null>(null);
  const availableKeys = (Object.keys(hotspots) as StageHotspotKey[]).filter((k) => hotspots[k]);

  // Por enquanto sempre usamos a imagem padrão de alta resolução,
  // até termos foto real do veículo cadastrado.
  const heroImage = imageUrl ?? obdDefaultVehicle;

  const bg = dark
    ? "radial-gradient(120% 90% at 50% 30%, #0f1419 0%, #050608 80%)"
    : "radial-gradient(120% 90% at 50% 30%, #ffffff 0%, #e2e8f0 80%)";
  const fg = dark ? "#fafafa" : "#0a0a0a";
  const fgMuted = dark ? "#a1a1aa" : "#64748b";
  const border = dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)";

  // Distribuir até 4 anéis: 2 à esquerda (topo/baixo) + 2 à direita (topo/baixo)
  const leftRings = rings.slice(0, 2);
  const rightRings = rings.slice(2, 4);

  return (
    <div
      className="relative rounded-[28px] overflow-hidden"
      style={{ background: bg, border: `1px solid ${border}`, minHeight: 460 }}
    >
      {/* Header: nome do veículo + tag powertrain + status conexão */}
      <div className="absolute top-4 left-4 right-4 z-20 flex items-start justify-between">
        <div className="min-w-0">
          <h2 className="text-[22px] font-semibold leading-tight truncate max-w-[60vw]" style={{ color: fg }}>
            {vehicleName}
          </h2>
          <div className="flex items-center gap-2 mt-1">
            <span
              className="text-[9px] font-bold px-2 py-0.5 rounded-md border"
              style={{ color: "#22c55e", borderColor: "#22c55e60" }}
            >
              {powertrainShort}
            </span>
            <span className="text-[11px] font-mono" style={{ color: fgMuted }}>{plate}</span>
          </div>
        </div>
        {connected && (
          <span className="flex items-center gap-1.5 text-[10px] font-bold" style={{ color: "#22c55e" }}>
            <Wifi className="w-3 h-3" />
            <span>Conectado</span>
          </span>
        )}
      </div>

      {/* Anéis à esquerda */}
      <div className="absolute left-3 top-[88px] z-10 flex flex-col gap-4">
        {leftRings.map((r) => (
          <Ring key={r.label} stat={r} dark={dark} />
        ))}
      </div>
      {/* Anéis à direita */}
      <div className="absolute right-3 top-[88px] z-10 flex flex-col gap-4">
        {rightRings.map((r) => (
          <Ring key={r.label} stat={r} dark={dark} />
        ))}
      </div>

      {/* Piso / sombra projetada do veículo */}
      <div
        className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
        style={{
          bottom: 60,
          width: "55%",
          height: 26,
          background: "radial-gradient(ellipse at center, rgba(0,0,0,0.45) 0%, transparent 70%)",
          filter: "blur(9px)",
        }}
      />

      {/* Imagem do veículo — fixa, vista lateral completa */}
      <div className="absolute inset-0 flex items-center justify-center pt-6 pb-12">
        <div className="relative" style={{ width: "78%", maxWidth: 380, aspectRatio: "16/10" }}>
          <img
            src={heroImage}
            alt={vehicleName}
            draggable={false}
            loading="lazy"
            width={1536}
            height={1024}
            className="w-full h-full object-contain drop-shadow-2xl"
            style={{ filter: dark ? "brightness(1.02) contrast(1.04)" : "none" }}
          />

          {/* Hotspots fixos sobre a imagem com etiquetas conectadas */}
          {availableKeys.map((key) => {
            const meta = HOTSPOT_POS[key];
            const Icon = meta.icon;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActive(key)}
                className="absolute -translate-x-1/2 -translate-y-1/2 group"
                style={{ left: meta.left, top: meta.top }}
                aria-label={meta.label}
              >
                {/* etiqueta + linha conectora */}
                <span
                  className="absolute left-1/2 -translate-x-1/2 text-[9px] font-bold tracking-[0.15em] whitespace-nowrap px-2 py-0.5 rounded-md"
                  style={{
                    color: fg,
                    background: dark ? "rgba(0,0,0,0.7)" : "rgba(255,255,255,0.9)",
                    border: `1px solid ${meta.color}60`,
                    [meta.labelSide === "top" ? "bottom" : "top"]: 28,
                  }}
                >
                  {meta.label}
                </span>
                <span
                  className="absolute left-1/2 -translate-x-1/2 w-px"
                  style={{
                    height: 12,
                    background: `linear-gradient(to ${meta.labelSide === "top" ? "top" : "bottom"}, ${meta.color}, transparent)`,
                    [meta.labelSide === "top" ? "bottom" : "top"]: 14,
                  }}
                />
                <span
                  className="relative flex items-center justify-center w-7 h-7 rounded-full ring-2 ring-white/30"
                  style={{ background: meta.color, boxShadow: `0 0 14px ${meta.color}80` }}
                >
                  <span
                    className="absolute inset-0 rounded-full animate-ping"
                    style={{ background: meta.color, opacity: 0.45 }}
                  />
                  <Icon className="w-3.5 h-3.5 text-white relative z-10" />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Faixa inferior */}
      <p
        className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[9px] uppercase tracking-[0.3em] font-semibold"
        style={{ color: fgMuted }}
      >
        toque nos pontos verdes para inspecionar
      </p>

      {/* Painel info hotspot */}
      <AnimatePresence>
        {active && hotspots[active] && (
          <HotspotPanel
            info={hotspots[active]!}
            color={HOTSPOT_POS[active].color}
            onClose={() => setActive(null)}
            dark={dark}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function Ring({ stat, dark }: { stat: RingStat; dark: boolean }) {
  const pct = Math.max(0, Math.min(100, (stat.value / Math.max(stat.max, 1)) * 100));
  const r = 30;
  const c = 2 * Math.PI * r;
  const trackColor = dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  const fg = dark ? "#fafafa" : "#0a0a0a";
  const fgMuted = dark ? "#a1a1aa" : "#64748b";
  const Icon = stat.icon ?? RING_ICONS[stat.label] ?? Battery;
  return (
    <div className="flex flex-col items-center" style={{ width: 76 }}>
      <div className="relative">
        <svg width="76" height="76" viewBox="0 0 76 76" className="-rotate-90">
          <circle cx="38" cy="38" r={r} fill="none" stroke={trackColor} strokeWidth="5" />
          <circle
            cx="38" cy="38" r={r} fill="none"
            stroke={stat.color} strokeWidth="5" strokeLinecap="round"
            strokeDasharray={`${(c * pct) / 100} ${c}`}
            style={{ filter: `drop-shadow(0 0 4px ${stat.color}90)` }}
          />
        </svg>
        <Icon
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4"
          style={{ color: stat.color }}
        />
      </div>
      <p
        className="text-[8px] uppercase tracking-widest font-bold mt-1 text-center"
        style={{ color: fgMuted }}
      >
        {stat.label}
      </p>
      <p className="text-[14px] font-bold tabular-nums leading-none mt-0.5" style={{ color: fg }}>
        {Math.round(stat.value)}
        <span className="text-[9px] ml-0.5 font-medium" style={{ color: fgMuted }}>
          {stat.unit ?? "%"}
        </span>
      </p>
    </div>
  );
}

function HotspotPanel({
  info, color, onClose, dark,
}: {
  info: StageHotspotInfo; color: string; onClose: () => void; dark: boolean;
}) {
  const bg = dark ? "#141414" : "#ffffff";
  const fg = dark ? "#fafafa" : "#0a0a0a";
  const fgMuted = dark ? "#a1a1aa" : "#737373";
  const toneColor = (t?: StageMetricLine["tone"]) =>
    t === "good" ? "#10b981" : t === "warn" ? "#f59e0b" : t === "bad" ? "#ef4444" : fg;
  const hasIssue = info.lines.some((l) => l.tone === "bad");
  return (
    <motion.div
      initial={{ y: 30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 30, opacity: 0 }}
      transition={{ duration: 0.22 }}
      className="absolute inset-x-3 bottom-3 rounded-2xl p-4 shadow-2xl z-20"
      style={{
        background: bg,
        border: `1px solid ${dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)"}`,
      }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
          <div>
            <p className="text-sm font-semibold flex items-center gap-1" style={{ color: fg }}>
              {info.title}
              {hasIssue && <AlertTriangle className="w-3.5 h-3.5 text-red-500" />}
            </p>
            {info.subtitle && <p className="text-[10px]" style={{ color: fgMuted }}>{info.subtitle}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-full flex items-center justify-center"
          style={{
            background: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
            color: fgMuted,
          }}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {info.lines.map((l, i) => (
          <div
            key={i}
            className="rounded-xl px-3 py-2"
            style={{ background: dark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)" }}
          >
            <p className="text-[9px] uppercase tracking-wider font-bold" style={{ color: fgMuted }}>
              {l.label}
            </p>
            <p className="text-base font-light tabular-nums" style={{ color: toneColor(l.tone) }}>
              {l.value}
            </p>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
