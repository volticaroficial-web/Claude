// Palco central com veículo em pseudo-3D rotativo + hotspots clicáveis.
// O usuário arrasta horizontalmente para girar o carro. Conforme o ângulo,
// hotspots diferentes ficam ativos: frente (motor), lateral (bateria), traseira (combustível).
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Flame, Battery, Fuel, Gauge, X, RotateCw } from "lucide-react";

export type StageHotspotKey = "engine" | "battery" | "fuel" | "wheels";

export type StageMetricLine = { label: string; value: string; tone?: "good" | "warn" | "bad" | "muted" };

export type StageHotspotInfo = {
  key: StageHotspotKey;
  title: string;
  subtitle?: string;
  lines: StageMetricLine[];
};

type Props = {
  vehicleName: string;
  plate: string;
  powertrainShort: string; // BEV / HEV / ICE...
  imageUrl?: string | null;
  hotspots: Partial<Record<StageHotspotKey, StageHotspotInfo>>;
  dark?: boolean;
};

const HOTSPOT_META: Record<StageHotspotKey, { icon: typeof Flame; color: string; angleCenter: number; pos: { left: string; top: string }; label: string }> = {
  // angleCenter em graus (0 = frente do carro virada pro usuário; 180 = traseira)
  engine:  { icon: Flame,   color: "#ef4444", angleCenter: 0,   pos: { left: "22%", top: "44%" }, label: "Motor" },
  wheels:  { icon: Gauge,   color: "#3b82f6", angleCenter: 90,  pos: { left: "50%", top: "78%" }, label: "Rodas" },
  fuel:    { icon: Fuel,    color: "#f59e0b", angleCenter: 180, pos: { left: "78%", top: "44%" }, label: "Tanque" },
  battery: { icon: Battery, color: "#10b981", angleCenter: 270, pos: { left: "50%", top: "60%" }, label: "Bateria" },
};

function angularDistance(a: number, b: number) {
  const d = Math.abs(((a - b) % 360 + 540) % 360 - 180);
  return d;
}

export function VehicleStage3D({ vehicleName, plate, powertrainShort, imageUrl, hotspots, dark = false }: Props) {
  const [angle, setAngle] = useState(0);
  const [active, setActive] = useState<StageHotspotKey | null>(null);
  const dragRef = useRef<{ x: number; angle: number } | null>(null);
  const autoRef = useRef<number | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);

  // Auto rotação leve quando ocioso
  useEffect(() => {
    if (!autoRotate) return;
    const id = window.setInterval(() => setAngle((a) => a + 0.4), 40);
    autoRef.current = id;
    return () => window.clearInterval(id);
  }, [autoRotate]);

  const onPointerDown = (e: React.PointerEvent) => {
    setAutoRotate(false);
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = { x: e.clientX, angle };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    setAngle(dragRef.current.angle + dx * 0.6);
  };
  const onPointerUp = () => { dragRef.current = null; };

  const normalized = ((angle % 360) + 360) % 360;

  const availableKeys = useMemo(
    () => (Object.keys(hotspots) as StageHotspotKey[]).filter((k) => hotspots[k]),
    [hotspots],
  );

  const surface = dark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)";
  const border = dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const fg = dark ? "#fafafa" : "#0a0a0a";
  const fgMuted = dark ? "#a1a1aa" : "#737373";

  return (
    <div
      className="relative rounded-3xl overflow-hidden"
      style={{
        background: dark
          ? "radial-gradient(120% 80% at 50% 30%, #1a1a1a 0%, #0a0a0a 70%)"
          : "radial-gradient(120% 80% at 50% 30%, #f8fafc 0%, #e2e8f0 70%)",
        border: `1px solid ${border}`,
        height: 360,
      }}
    >
      {/* Header info */}
      <div className="absolute top-3 left-4 right-4 flex items-center justify-between z-10">
        <div>
          <p className="text-[9px] uppercase tracking-[0.25em] font-bold" style={{ color: fgMuted }}>
            {powertrainShort} · {plate}
          </p>
          <p className="text-sm font-semibold truncate" style={{ color: fg }}>{vehicleName}</p>
        </div>
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className="w-8 h-8 rounded-full flex items-center justify-center transition-colors"
          style={{ background: surface, color: fgMuted }}
          aria-label="Alternar rotação"
          title={autoRotate ? "Pausar rotação" : "Rotação automática"}
        >
          <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? "animate-spin" : ""}`} style={{ animationDuration: "8s" }} />
        </button>
      </div>

      {/* Piso / sombra */}
      <div
        className="absolute left-1/2 -translate-x-1/2"
        style={{
          bottom: 40,
          width: "70%",
          height: 20,
          background: "radial-gradient(ellipse at center, rgba(0,0,0,0.35) 0%, transparent 70%)",
          filter: "blur(6px)",
        }}
      />

      {/* Pseudo-3D Vehicle */}
      <div
        className="absolute inset-0 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ perspective: "1200px" }}
      >
        <motion.div
          animate={{ rotateY: angle }}
          transition={{ type: "tween", ease: "linear", duration: 0.05 }}
          style={{
            transformStyle: "preserve-3d",
            width: "75%",
            maxWidth: 340,
            aspectRatio: "16/9",
            position: "relative",
          }}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={vehicleName}
              draggable={false}
              className="w-full h-full object-contain drop-shadow-2xl"
              style={{ filter: dark ? "brightness(0.95) contrast(1.05)" : "none" }}
            />
          ) : (
            // Silhueta SVG fallback
            <svg viewBox="0 0 320 180" className="w-full h-full">
              <defs>
                <linearGradient id="carBody" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={dark ? "#3f3f46" : "#94a3b8"} />
                  <stop offset="1" stopColor={dark ? "#18181b" : "#475569"} />
                </linearGradient>
              </defs>
              <path
                d="M 30 110 Q 30 85 60 80 L 90 70 Q 130 55 180 55 Q 220 55 250 70 L 280 80 Q 295 85 295 110 L 290 130 L 30 130 Z"
                fill="url(#carBody)"
                stroke={dark ? "#52525b" : "#64748b"}
                strokeWidth="1.5"
              />
              <circle cx="80" cy="135" r="14" fill="#18181b" stroke={dark ? "#52525b" : "#94a3b8"} strokeWidth="2" />
              <circle cx="240" cy="135" r="14" fill="#18181b" stroke={dark ? "#52525b" : "#94a3b8"} strokeWidth="2" />
              <path d="M 110 70 L 175 70 L 175 95 L 100 95 Z" fill={dark ? "#27272a" : "#cbd5e1"} opacity="0.85" />
              <path d="M 180 70 L 240 75 L 250 95 L 180 95 Z" fill={dark ? "#27272a" : "#cbd5e1"} opacity="0.85" />
            </svg>
          )}

          {/* Reflexo de espelho — contra-face quando girado */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              transform: "rotateY(180deg)",
              backfaceVisibility: "hidden",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: fgMuted,
              fontSize: 10,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
            }}
          >
            {imageUrl ? (
              <img
                src={imageUrl}
                alt=""
                draggable={false}
                style={{ width: "100%", height: "100%", objectFit: "contain", transform: "scaleX(-1)", filter: "brightness(0.7)" }}
              />
            ) : (
              <span>traseira</span>
            )}
          </div>
        </motion.div>
      </div>

      {/* Hotspots — posicionados em 2D, ativados conforme rotação */}
      <div className="absolute inset-0 pointer-events-none">
        {availableKeys.map((key) => {
          const meta = HOTSPOT_META[key];
          const dist = angularDistance(normalized, meta.angleCenter);
          const visible = dist <= 70;
          const opacity = visible ? Math.max(0.35, 1 - dist / 90) : 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActive(key)}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 transition-all"
              style={{
                left: meta.pos.left,
                top: meta.pos.top,
                opacity,
                pointerEvents: visible ? "auto" : "none",
              }}
              aria-label={meta.label}
            >
              <span
                className="relative flex items-center justify-center w-9 h-9 rounded-full shadow-lg"
                style={{ background: meta.color }}
              >
                <span
                  className="absolute inset-0 rounded-full animate-ping"
                  style={{ background: meta.color, opacity: 0.45 }}
                />
                <meta.icon className="w-4 h-4 text-white relative z-10" />
              </span>
              <span
                className="absolute left-1/2 -translate-x-1/2 mt-1 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap"
                style={{ color: fg }}
              >
                {meta.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Indicador de rotação */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
        {[0, 90, 180, 270].map((a) => {
          const dist = angularDistance(normalized, a);
          const on = dist < 45;
          return (
            <span
              key={a}
              className="h-1 rounded-full transition-all"
              style={{
                width: on ? 18 : 6,
                background: on ? (dark ? "#fafafa" : "#0a0a0a") : (dark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.2)"),
              }}
            />
          );
        })}
      </div>
      <p
        className="absolute bottom-7 left-1/2 -translate-x-1/2 text-[9px] uppercase tracking-[0.25em] font-semibold"
        style={{ color: fgMuted }}
      >
        arraste para girar
      </p>

      {/* Painel info do hotspot */}
      <AnimatePresence>
        {active && hotspots[active] && (
          <HotspotPanel
            info={hotspots[active]!}
            color={HOTSPOT_META[active].color}
            onClose={() => setActive(null)}
            dark={dark}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function HotspotPanel({ info, color, onClose, dark }: { info: StageHotspotInfo; color: string; onClose: () => void; dark: boolean }) {
  const bg = dark ? "#141414" : "#ffffff";
  const fg = dark ? "#fafafa" : "#0a0a0a";
  const fgMuted = dark ? "#a1a1aa" : "#737373";
  const toneColor = (t?: StageMetricLine["tone"]) =>
    t === "good" ? "#10b981" : t === "warn" ? "#f59e0b" : t === "bad" ? "#ef4444" : fg;
  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 20, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="absolute inset-x-3 bottom-3 rounded-2xl p-4 shadow-2xl z-20"
      style={{ background: bg, border: `1px solid ${dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)"}` }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: color }} />
          <div>
            <p className="text-sm font-semibold" style={{ color: fg }}>{info.title}</p>
            {info.subtitle && <p className="text-[10px]" style={{ color: fgMuted }}>{info.subtitle}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-full flex items-center justify-center"
          style={{ background: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)", color: fgMuted }}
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
            <p className="text-[9px] uppercase tracking-wider font-bold" style={{ color: fgMuted }}>{l.label}</p>
            <p className="text-base font-light tabular-nums" style={{ color: toneColor(l.tone) }}>{l.value}</p>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

export function HotspotPlaceholder({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
