import { motion } from "framer-motion";

type Ring = { value: number; label: string; color: string };

export function ActivityRings({ rings, size = 200 }: { rings: [Ring, Ring, Ring]; size?: number }) {
  const cx = size / 2;
  const cy = size / 2;
  const stroke = size * 0.09;
  const gap = stroke * 0.4;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
        {rings.map((ring, i) => {
          const r = (size / 2) - stroke / 2 - i * (stroke + gap);
          const circ = 2 * Math.PI * r;
          const offset = circ - (Math.min(100, ring.value) / 100) * circ;
          return (
            <g key={i}>
              <circle cx={cx} cy={cy} r={r} strokeWidth={stroke} fill="none" stroke={ring.color} opacity={0.18} />
              <motion.circle
                cx={cx} cy={cy} r={r} strokeWidth={stroke} fill="none"
                stroke={ring.color} strokeLinecap="round" strokeDasharray={circ}
                initial={{ strokeDashoffset: circ }}
                animate={{ strokeDashoffset: offset }}
                transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: i * 0.1 }}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function CountUp({ value, decimals = 0, suffix = "", prefix = "" }: { value: number; decimals?: number; suffix?: string; prefix?: string }) {
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="tabular-nums"
    >
      {prefix}
      {decimals > 0 ? value.toFixed(decimals) : Math.round(value).toLocaleString("pt-BR")}
      {suffix}
    </motion.span>
  );
}

export function RadialGauge({ value, max = 100, label, color = "hsl(var(--primary))", size = 140 }: { value: number; max?: number; label: string; color?: string; size?: number }) {
  const pct = Math.min(100, (value / max) * 100);
  const r = size / 2 - 12;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
        <circle cx={size/2} cy={size/2} r={r} strokeWidth="10" fill="none" className="stroke-muted" />
        <motion.circle
          cx={size/2} cy={size/2} r={r} strokeWidth="10" fill="none" strokeLinecap="round"
          stroke={color} strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold tabular-nums" style={{ color }}>{Math.round(value)}</span>
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}
