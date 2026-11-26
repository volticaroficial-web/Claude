// Renderiza um mostrador em vários estilos visuais (big number, analógico,
// barras, sparkline, área, donut, LED bar). Visual neon dark-friendly.
//
// REGRA PROFISSIONAL: nunca inventamos valor. Se `value === null` (sem
// leitura real do PID) exibimos estado explícito "SEM DADOS". Bares,
// analógico e donut NÃO desenham 0% "fantasma" quando não há leitura —
// mostram overlay de estado. Sparkline/Área exigem histórico real.
import { ResponsiveContainer, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell } from "recharts";
import { getMetric } from "@/lib/obd-metrics-catalog";
import type { CustomGaugeStyle } from "@/lib/obd-customization.functions";

interface Props {
  metricKey: string;
  style: CustomGaugeStyle;
  value: number | null;
  unit?: string;
  history?: number[];
  title?: string;
}

const NEON = "#22c55e";

function pct(value: number, min: number, max: number) {
  if (max === min) return 0;
  return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
}

function statusColor(metricKey: string, value: number | null): string {
  const m = getMetric(metricKey);
  if (!m || value == null) return NEON;
  if (m.healthyMax != null && value > m.healthyMax) return "#ef4444";
  if (m.healthyMin != null && value < m.healthyMin) return "#f59e0b";
  return "#22c55e";
}

export function GaugeRenderer({ metricKey, style, value, unit, history = [], title }: Props) {
  const m = getMetric(metricKey);
  if (!m) return <div className="text-xs text-zinc-500 p-4">Métrica não encontrada</div>;
  const Icon = m.icon;
  const color = statusColor(metricKey, value);
  const u = unit ?? m.unit;
  const min = m.min ?? 0;
  const max = m.max ?? (typeof value === "number" ? Math.max(value * 1.5, 100) : 100);
  const label = title ?? m.shortLabel ?? m.label;
  const hasValue = value != null && Number.isFinite(value);
  const display: number | string = hasValue ? Math.round((value as number) * 100) / 100 : "—";
  const data = history.length ? history.map((v, i) => ({ i, v })) : [];

  // Wrapper comum
  return (
    <div className="w-full h-full flex flex-col overflow-hidden min-w-0">
      <div className="flex items-center justify-between mb-2 px-1 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${m.color}20`, color: m.color }}>
            <Icon className="w-3.5 h-3.5" />
          </div>
          <p className="text-[10px] uppercase tracking-[0.18em] font-black truncate" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>{label}</p>
        </div>
        <span className="text-[9px] font-black uppercase tracking-wider shrink-0" style={{ color: NEON, opacity: 0.6 }}>{styleLabel(style)}</span>
      </div>
      <div className="flex-1 min-h-0 min-w-0 flex items-center justify-center w-full overflow-hidden">
        {hasValue
          ? renderStyle(style, display, u, color, value as number, min, max, data)
          : <NoDataState style={style} unit={u} />}
      </div>
    </div>
  );
}

function NoDataState({ style, unit }: { style: CustomGaugeStyle; unit: string }) {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-1 px-2 text-center">
      <span className="text-[10px] font-black tracking-[0.24em] uppercase text-zinc-500">
        Sem dados
      </span>
      <span className="text-[9px] font-semibold text-zinc-600">
        Aguardando leitura real{unit ? ` · ${unit}` : ""}
      </span>
      <span className="text-[8px] font-black tracking-widest text-zinc-700 mt-1">
        {styleLabel(style)}
      </span>
    </div>
  );
}

function styleLabel(s: CustomGaugeStyle): string {
  return { "big-number": "DIGITAL", "analog": "ANALÓGICO", "bar-h": "BARRA H", "bar-v": "BARRA V",
    "sparkline": "LINHA", "area": "ÁREA", "donut": "DONUT", "led-bar": "LED" }[s];
}

function renderStyle(
  style: CustomGaugeStyle,
  display: number | string, unit: string, color: string,
  raw: number, min: number, max: number,
  data: { i: number; v: number }[],
) {
  if (style === "big-number") return <BigNumber display={display} unit={unit} color={color} />;
  if (style === "analog") return <AnalogGauge value={raw} min={min} max={max} color={color} display={display} unit={unit} />;
  if (style === "bar-h") return <BarH value={raw} min={min} max={max} color={color} display={display} unit={unit} />;
  if (style === "bar-v") return <BarV value={raw} min={min} max={max} color={color} display={display} unit={unit} />;
  if (style === "sparkline") return <Sparkline data={data} color={color} display={display} unit={unit} />;
  if (style === "area") return <AreaMini data={data} color={color} display={display} unit={unit} />;
  if (style === "donut") return <Donut value={raw} min={min} max={max} color={color} display={display} unit={unit} />;
  if (style === "led-bar") return <LedBar value={raw} min={min} max={max} color={color} display={display} unit={unit} />;
  return null;
}

function BigNumber({ display, unit, color }: { display: number | string; unit: string; color: string }) {
  return (
    <div className="flex flex-col items-center justify-center w-full">
      <span className="font-black tabular-nums leading-none" style={{
        color, fontSize: "clamp(2.2rem, 9vw, 4rem)",
        textShadow: `0 0 18px ${color}90, 0 0 36px ${color}55`,
        fontFamily: "'Orbitron', 'Rajdhani', system-ui, sans-serif",
      }}>{display}</span>
      {unit && <span className="text-xs mt-1 font-black tracking-[0.2em]" style={{ color: "var(--obd-fg-muted)" }}>{unit}</span>}
    </div>
  );
}

function AnalogGauge({ value, min, max, color, display, unit }: { value: number; min: number; max: number; color: string; display: number | string; unit: string }) {
  const p = pct(value, min, max);
  const angle = -120 + (p / 100) * 240; // -120deg → +120deg
  return (
    <div className="relative w-full aspect-square max-w-[180px]">
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="6" strokeDasharray="176 264" strokeDashoffset="0" transform="rotate(60 50 50)" />
        <circle cx="50" cy="50" r="42" fill="none" stroke={color} strokeWidth="6" strokeDasharray={`${(p / 100) * 176} 264`} strokeDashoffset="0" transform="rotate(60 50 50)" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-black tabular-nums" style={{ color, textShadow: `0 0 10px ${color}90` }}>{display}</span>
        {unit && <span className="text-[10px] font-black tracking-widest" style={{ color: "var(--obd-fg-muted)" }}>{unit}</span>}
      </div>
      <div className="absolute inset-0 flex items-end justify-center pb-1">
        <div className="w-1 h-8 origin-bottom rounded-full" style={{ background: color, transform: `rotate(${angle}deg) translateY(-30%)`, boxShadow: `0 0 8px ${color}` }} />
      </div>
    </div>
  );
}

function BarH({ value, min, max, color, display, unit }: { value: number; min: number; max: number; color: string; display: number | string; unit: string }) {
  const p = pct(value, min, max);
  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-2xl font-black tabular-nums" style={{ color, textShadow: `0 0 8px ${color}80` }}>{display}</span>
        {unit && <span className="text-[10px] font-black tracking-widest" style={{ color: "var(--obd-fg-muted)" }}>{unit}</span>}
      </div>
      <div className="w-full h-3 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,.06)" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${p}%`, background: `linear-gradient(90deg, ${color}88, ${color})`, boxShadow: `0 0 10px ${color}` }} />
      </div>
      <div className="flex justify-between text-[9px] font-black" style={{ color: "var(--obd-fg-muted)" }}>
        <span>{min}</span><span>{max}</span>
      </div>
    </div>
  );
}

function BarV({ value, min, max, color, display, unit }: { value: number; min: number; max: number; color: string; display: number | string; unit: string }) {
  const p = pct(value, min, max);
  return (
    <div className="flex items-center gap-3 h-full w-full justify-center">
      <div className="h-full max-h-[140px] w-4 rounded-full overflow-hidden flex flex-col justify-end" style={{ background: "rgba(255,255,255,.06)" }}>
        <div style={{ height: `${p}%`, background: `linear-gradient(0deg, ${color}, ${color}55)`, boxShadow: `0 0 10px ${color}` }} />
      </div>
      <div className="flex flex-col">
        <span className="text-2xl font-black tabular-nums" style={{ color, textShadow: `0 0 8px ${color}80` }}>{display}</span>
        {unit && <span className="text-[10px] font-black tracking-widest" style={{ color: "var(--obd-fg-muted)" }}>{unit}</span>}
      </div>
    </div>
  );
}

function Sparkline({ data, color, display, unit }: { data: { i: number; v: number }[]; color: string; display: number | string; unit: string }) {
  if (data.length < 2) {
    return (
      <div className="w-full flex flex-col items-center justify-center gap-1 py-2">
        <span className="text-xl font-black tabular-nums" style={{ color, textShadow: `0 0 8px ${color}80` }}>{display}</span>
        {unit && <span className="text-[10px] font-black tracking-widest" style={{ color: "var(--obd-fg-muted)" }}>{unit}</span>}
        <span className="text-[9px] text-zinc-500">histórico insuficiente</span>
      </div>
    );
  }
  return (
    <div className="w-full h-full flex flex-col min-h-0">
      <div className="flex items-baseline justify-between px-1">
        <span className="text-xl font-black tabular-nums" style={{ color, textShadow: `0 0 8px ${color}80` }}>{display}</span>
        {unit && <span className="text-[10px] font-black tracking-widest" style={{ color: "var(--obd-fg-muted)" }}>{unit}</span>}
      </div>
      <div className="flex-1 min-h-[36px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <Line type="monotone" dataKey="v" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function AreaMini({ data, color, display, unit }: { data: { i: number; v: number }[]; color: string; display: number | string; unit: string }) {
  if (data.length < 2) {
    return (
      <div className="w-full flex flex-col items-center justify-center gap-1 py-2">
        <span className="text-xl font-black tabular-nums" style={{ color, textShadow: `0 0 8px ${color}80` }}>{display}</span>
        {unit && <span className="text-[10px] font-black tracking-widest" style={{ color: "var(--obd-fg-muted)" }}>{unit}</span>}
        <span className="text-[9px] text-zinc-500">histórico insuficiente</span>
      </div>
    );
  }
  const gradId = `g-${color.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <div className="w-full h-full flex flex-col min-h-0">
      <div className="flex items-baseline justify-between px-1">
        <span className="text-xl font-black tabular-nums" style={{ color, textShadow: `0 0 8px ${color}80` }}>{display}</span>
        {unit && <span className="text-[10px] font-black tracking-widest" style={{ color: "var(--obd-fg-muted)" }}>{unit}</span>}
      </div>
      <div className="flex-1 min-h-[36px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.7} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${gradId})`} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function Donut({ value, min, max, color, display, unit }: { value: number; min: number; max: number; color: string; display: number | string; unit: string }) {
  const p = pct(value, min, max);
  const data = [{ v: p }, { v: 100 - p }];
  return (
    <div className="relative w-full aspect-square max-w-[180px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="v" innerRadius="68%" outerRadius="95%" startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}>
            <Cell fill={color} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
            <Cell fill="rgba(255,255,255,.07)" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-black tabular-nums" style={{ color, textShadow: `0 0 10px ${color}90` }}>{display}</span>
        {unit && <span className="text-[10px] font-black tracking-widest" style={{ color: "var(--obd-fg-muted)" }}>{unit}</span>}
      </div>
    </div>
  );
}

function LedBar({ value, min, max, color, display, unit }: { value: number; min: number; max: number; color: string; display: number | string; unit: string }) {
  const segments = 16;
  const p = pct(value, min, max);
  const lit = Math.round((p / 100) * segments);
  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-2xl font-black tabular-nums" style={{ color, textShadow: `0 0 8px ${color}80` }}>{display}</span>
        {unit && <span className="text-[10px] font-black tracking-widest" style={{ color: "var(--obd-fg-muted)" }}>{unit}</span>}
      </div>
      <div className="flex gap-[3px] w-full">
        {Array.from({ length: segments }).map((_, i) => {
          const on = i < lit;
          const segColor = i < segments * 0.6 ? "#22c55e" : i < segments * 0.85 ? "#f59e0b" : "#ef4444";
          return (
            <div key={i} className="flex-1 h-5 rounded-sm" style={{
              background: on ? segColor : "rgba(255,255,255,.06)",
              boxShadow: on ? `0 0 8px ${segColor}` : "none",
              transition: "all .15s",
            }} />
          );
        })}
      </div>
    </div>
  );
}
