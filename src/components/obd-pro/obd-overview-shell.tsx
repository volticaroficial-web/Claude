// Página inicial da OBD — layout "Glass Cockpit iOS" (referência aprovada pelo usuário).
//
// REGRA INEGOCIÁVEL (mem://constraints/obd-seriousness):
// nenhum dado fake. PID sem leitura mostra "—" + estado explícito.
// Sparklines só aparecem quando há histórico real desta sessão.
//
// Lista vertical de métricas:
//  - Conectado + discovery concluído → todos os PIDs SAE J1979 que a ECU
//    reportou como suportados (no máximo 5 visíveis, scroll interno).
//  - Sem conexão → 5 PIDs canônicos como amostra/preview.
//  - Toque em uma linha → /obd_/mostradores?pid=XXXX (pré-seleciona o PID
//    no wizard "Adicionar mostrador").

import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Gauge as DefaultIcon, type LucideIcon } from "lucide-react";
import { ResponsiveContainer, LineChart, Line } from "recharts";
import { METRICS_CATALOG, getMetric, type MetricDef } from "@/lib/obd-metrics-catalog";
import { getPidEntry } from "@/lib/obd/pid-catalog";
import { useObdSupportedPids } from "@/hooks/use-obd-supported-pids";

export type OverviewShellCtx = {
  values: Record<string, { value?: number | null; unit?: string }>;
  healthScore: number | null;
  batterySoh: number | null;
  activeDtcs: string[];
  vin: string | null;
  vehicleName: string;
  connection: { connected: boolean; deviceName?: string; latencyMs: number | null };
  hasEngine: boolean;
  hasBattery: boolean;
};

// Cores iOS / Vision Pro
const C = {
  ok: "#30D158",
  info: "#64D2FF",
  cyan: "#00C7FF",
  warn: "#FF9F0A",
  fail: "#FF453A",
  violet: "#BF5AF2",
  amber: "#FFB340",
  text: "#ffffff",
  mute: "rgba(235,235,245,0.55)",
  dim: "rgba(235,235,245,0.35)",
};

const RPM_MAX = 8000;

// PIDs canônicos exibidos como amostra quando offline (preview).
const SAMPLE_PIDS = ["0105", "010D", "012F", "0142", "010F"];

// Quantas linhas ficam visíveis sem scroll (resto rola dentro do card).
const VISIBLE_ROWS = 5;
const ROW_HEIGHT = 64; // ≈ altura real de cada MetricRow (px)

// ─────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────
function findMetricByPid(pid: string): MetricDef | undefined {
  const up = pid.toUpperCase();
  return METRICS_CATALOG.find((m) => m.pid?.toUpperCase() === up);
}

function unitForPid(pid: string, ctxUnit?: string): string {
  if (ctxUnit) return ctxUnit;
  const m = findMetricByPid(pid);
  if (m?.unit) return m.unit;
  const entry = getPidEntry(pid);
  return entry?.unit ?? "";
}

function labelForPid(pid: string): { label: string; sub: string } {
  const m = findMetricByPid(pid);
  if (m) return { label: m.label, sub: m.shortLabel ?? m.category };
  const entry = getPidEntry(pid);
  if (entry) return { label: entry.label, sub: pid.toUpperCase() };
  return { label: `PID ${pid.toUpperCase()}`, sub: "SAE J1979" };
}

function iconForPid(pid: string): { Icon: LucideIcon; color: string } {
  const m = findMetricByPid(pid);
  if (m) return { Icon: m.icon, color: m.color };
  return { Icon: DefaultIcon, color: C.info };
}

function digitsForPid(pid: string): number {
  // tensão (V) e correções finas com 1 casa; resto inteiro.
  if (pid.toUpperCase() === "0142") return 1;
  const m = findMetricByPid(pid);
  if (m?.unit === "V") return 1;
  return 0;
}

// ─────────────────────────────────────────────────────────────────────────
//  Componente principal
// ─────────────────────────────────────────────────────────────────────────
export function ObdOverviewShell({ vehicleId, ctx }: { vehicleId: number; ctx: OverviewShellCtx }) {
  const navigate = useNavigate();
  const support = useObdSupportedPids();

  // PIDs exibidos na lista vertical.
  // - Conectado + discovery → suportados da ECU.
  // - Caso contrário → amostra fixa.
  const displayedPids = useMemo(() => {
    if (support.ready && support.supported.size > 0) {
      // Mode 01 apenas (lista do dashboard). Mantém ordem natural por código.
      const list = Array.from(support.supported)
        .filter((p) => p.startsWith("01"))
        .sort();
      return list.length > 0 ? list : SAMPLE_PIDS;
    }
    return SAMPLE_PIDS;
  }, [support.ready, support.supported]);

  // Histórico em memória — só amostras REAIS recebidas desta sessão.
  const historyRef = useRef<Record<string, Array<{ t: number; v: number }>>>({});
  const [, tick] = useState(0);
  const startRef = useRef(Date.now());

  useEffect(() => {
    let changed = false;
    const now = (Date.now() - startRef.current) / 1000;
    for (const pid of displayedPids) {
      const raw = ctx.values[pid]?.value;
      if (typeof raw === "number" && Number.isFinite(raw)) {
        const arr = historyRef.current[pid] ?? (historyRef.current[pid] = []);
        const last = arr[arr.length - 1];
        if (!last || last.v !== raw || now - last.t > 0.5) {
          arr.push({ t: Number(now.toFixed(1)), v: raw });
          if (arr.length > 60) arr.shift();
          changed = true;
        }
      }
    }
    if (changed) tick((n) => n + 1);
  }, [ctx.values, displayedPids]);

  const rpm = (() => {
    const raw = ctx.values["010C"]?.value;
    return typeof raw === "number" && Number.isFinite(raw) ? raw : null;
  })();

  const handlePidClick = (pid: string) => {
    navigate({
      to: "/garagem/veiculo/$id/obd/mostradores",
      params: { id: String(vehicleId) },
      search: { pid: pid.toUpperCase() } as Record<string, unknown>,
    });
  };

  return (
    <div className="space-y-4">
      {/* ─── Pílulas de status ─── */}
      <div className="flex items-center justify-between gap-2 px-1">
        <StatusPill
          dotColor={ctx.connection.connected ? C.ok : C.fail}
          label={ctx.connection.connected ? "Connected" : "Offline"}
          active={ctx.connection.connected}
        />
        <StatusPill
          dotColor={support.ready ? C.ok : C.mute}
          label={support.ready ? `${support.supported.size} PIDs` : "Live Data"}
          active={support.ready}
          hollow={!support.ready}
        />
      </div>

      {/* ─── Gauge circular RPM ─── */}
      <div className="relative flex items-center justify-center py-2">
        <RpmCircularGauge rpm={rpm} max={RPM_MAX} />
      </div>

      {/* ─── Lista de métricas (scroll interno após 5 itens) ─── */}
      <div
        className="space-y-2"
        style={
          displayedPids.length > VISIBLE_ROWS
            ? {
                maxHeight: VISIBLE_ROWS * ROW_HEIGHT + (VISIBLE_ROWS - 1) * 8,
                overflowY: "auto",
                paddingRight: 4,
                WebkitOverflowScrolling: "touch",
                scrollbarWidth: "thin",
              }
            : undefined
        }
      >
        {displayedPids.map((pid) => {
          const reading = ctx.values[pid];
          const value =
            typeof reading?.value === "number" && Number.isFinite(reading.value)
              ? reading.value
              : null;
          const { Icon, color } = iconForPid(pid);
          const { label, sub } = labelForPid(pid);
          return (
            <MetricRow
              key={pid}
              icon={Icon}
              iconColor={color}
              label={label}
              sub={sub}
              value={value}
              unit={unitForPid(pid, reading?.unit ?? undefined)}
              digits={digitsForPid(pid)}
              points={historyRef.current[pid] ?? []}
              sparkColor={C.ok}
              onClick={() => handlePidClick(pid)}
            />
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
//  Pílula de status
// ─────────────────────────────────────────────────────────────────────────
function StatusPill({
  dotColor, label, active, hollow,
}: { dotColor: string; label: string; active: boolean; hollow?: boolean }) {
  return (
    <div
      className="flex items-center gap-2 px-3.5 h-8 rounded-full"
      style={{
        background: hollow ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.08)",
        backdropFilter: "blur(20px) saturate(160%)",
        border: "1px solid rgba(255,255,255,0.10)",
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{
          background: dotColor,
          boxShadow: active ? `0 0 8px ${dotColor}` : "none",
        }}
      />
      <span
        className="text-[12px]"
        style={{
          color: active ? C.text : C.mute,
          fontWeight: 500,
          letterSpacing: "-0.01em",
        }}
      >
        {label}
      </span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
//  Gauge circular RPM (SVG, glow ciano)
// ─────────────────────────────────────────────────────────────────────────
function RpmCircularGauge({ rpm, max }: { rpm: number | null; max: number }) {
  const value = rpm ?? 0;
  const pct = Math.max(0, Math.min(1, value / max));

  const SIZE = 280;
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const R = 112;
  const STROKE = 14;

  const startAngle = -225;
  const endAngle = 45;
  const totalAngle = endAngle - startAngle;

  const polar = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + R * Math.cos(rad), y: cy + R * Math.sin(rad) };
  };

  const arcPath = (fromDeg: number, toDeg: number) => {
    const start = polar(fromDeg);
    const end = polar(toDeg);
    const large = toDeg - fromDeg > 180 ? 1 : 0;
    return `M ${start.x} ${start.y} A ${R} ${R} 0 ${large} 1 ${end.x} ${end.y}`;
  };

  const valueEnd = startAngle + totalAngle * pct;

  const ticks = Array.from({ length: 9 }).map((_, i) => {
    const a = startAngle + (i / 8) * totalAngle;
    return { i, angle: a, ...polar(a) };
  });

  return (
    <div className="relative" style={{ width: SIZE, height: SIZE }}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="overflow-visible">
        <defs>
          <linearGradient id="rpmTrackGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(100,210,255,0.10)" />
            <stop offset="100%" stopColor="rgba(0,199,255,0.04)" />
          </linearGradient>
          <linearGradient id="rpmArcGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0A84FF" />
            <stop offset="50%" stopColor="#00C7FF" />
            <stop offset="100%" stopColor="#64D2FF" />
          </linearGradient>
          <radialGradient id="rpmInnerGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(0,199,255,0.18)" />
            <stop offset="70%" stopColor="rgba(0,199,255,0.04)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
          <filter id="rpmGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle cx={cx} cy={cy} r={R - 8} fill="url(#rpmInnerGlow)" />

        <path
          d={arcPath(startAngle, endAngle)}
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={STROKE}
          fill="none"
          strokeLinecap="round"
        />

        {rpm !== null && pct > 0.001 ? (
          <path
            d={arcPath(startAngle, valueEnd)}
            stroke="url(#rpmArcGrad)"
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            filter="url(#rpmGlow)"
          />
        ) : null}

        {ticks.map(({ i, angle }) => {
          const inner = (() => {
            const rad = (angle * Math.PI) / 180;
            const r = R - STROKE / 2 - 16;
            return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
          })();
          return (
            <text
              key={i}
              x={inner.x}
              y={inner.y}
              fontSize="11"
              fontFamily="'Inter', system-ui, sans-serif"
              fill="rgba(235,235,245,0.45)"
              fontWeight={500}
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {i}
            </text>
          );
        })}

        {Array.from({ length: 32 }).map((_, i) => {
          const a = startAngle + (i / 32) * totalAngle;
          const rad = (a * Math.PI) / 180;
          const r1 = R + STROKE / 2 + 2;
          const r2 = R + STROKE / 2 + 6;
          return (
            <line
              key={`m${i}`}
              x1={cx + r1 * Math.cos(rad)}
              y1={cy + r1 * Math.sin(rad)}
              x2={cx + r2 * Math.cos(rad)}
              y2={cy + r2 * Math.sin(rad)}
              stroke="rgba(255,255,255,0.10)"
              strokeWidth={1}
            />
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-[11px] mb-1" style={{ color: C.mute, fontWeight: 500, letterSpacing: "0.04em" }}>RPM</span>
        <span
          className="leading-none"
          style={{
            fontSize: 56,
            fontWeight: 600,
            color: rpm !== null ? C.text : C.dim,
            fontVariantNumeric: "tabular-nums",
            letterSpacing: "-0.04em",
          }}
        >
          {rpm !== null ? Math.round(rpm).toLocaleString("pt-BR") : "—"}
        </span>
        <span className="text-[11px] mt-1" style={{ color: C.dim, fontWeight: 500 }}>rpm</span>
      </div>

      <div
        className="absolute left-0 right-0 flex items-center justify-between px-10 text-[10px]"
        style={{ bottom: 14, color: C.dim, fontWeight: 500, letterSpacing: "0.04em" }}
      >
        <span>0</span>
        <span>x1000</span>
        <span>8</span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
//  Linha de métrica
// ─────────────────────────────────────────────────────────────────────────
function MetricRow({
  icon: Icon, iconColor, label, sub, value, unit, digits,
  points, sparkColor, onClick,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; style?: React.CSSProperties }>;
  iconColor: string;
  label: string;
  sub: string;
  value: number | null;
  unit: string;
  digits: number;
  points: Array<{ t: number; v: number }>;
  sparkColor: string;
  onClick?: () => void;
}) {
  const display = value !== null
    ? value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits })
    : "—";

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 pl-2.5 pr-4 py-2.5 text-left active:scale-[.99] transition"
      style={{
        background: "rgba(255,255,255,0.05)",
        backdropFilter: "blur(20px) saturate(160%)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 18,
      }}
    >
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
        style={{
          background: `radial-gradient(circle at 30% 30%, ${iconColor}38, ${iconColor}12 70%)`,
          border: `1px solid ${iconColor}40`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08)`,
        }}
      >
        <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} style={{ color: iconColor }} />
      </div>

      <div className="flex-1 min-w-0">
        <p
          className="text-[13px] leading-tight truncate"
          style={{ color: C.text, fontWeight: 600, letterSpacing: "-0.01em" }}
        >
          {label}
        </p>
        <p
          className="text-[10.5px] leading-tight mt-0.5 truncate"
          style={{ color: C.dim, fontWeight: 500 }}
        >
          {sub}
        </p>
      </div>

      <div className="flex items-baseline gap-1 shrink-0">
        <span
          style={{
            fontSize: 20,
            fontWeight: 600,
            color: value !== null ? C.text : C.dim,
            fontVariantNumeric: "tabular-nums",
            letterSpacing: "-0.02em",
          }}
        >
          {display}
        </span>
        <span style={{ fontSize: 10.5, color: C.dim, fontWeight: 500 }}>{unit}</span>
      </div>

      <div className="w-12 h-6 shrink-0 ml-1">
        {points.length >= 2 ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 2, right: 0, left: 0, bottom: 2 }}>
              <Line
                type="monotone"
                dataKey="v"
                stroke={sparkColor}
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <svg viewBox="0 0 48 24" className="w-full h-full">
            <path
              d="M2 16 Q 10 12, 16 14 T 30 12 T 46 8"
              stroke={C.dim}
              strokeWidth={1}
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>
    </button>
  );
}

// Mantido para preservar API anterior (não usado atualmente, mas evita
// quebrar imports externos).
export { getMetric };
