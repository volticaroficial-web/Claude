// Card de métrica customizável (clique para trocar, estrela para fixar no painel).
import { MoreHorizontal, Star, Info, AlarmClock, WifiOff, CircleDashed } from "lucide-react";
import { getMetric } from "@/lib/obd-metrics-catalog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatAge } from "@/hooks/use-obd-reading";
import type { ObdReadingState } from "@/lib/obd/live-session";

export interface MetricValue {
  value: number | string | null;
  unit?: string;
  trend?: number[];
  status?: "good" | "warn" | "bad" | "neutral";
  note?: string;
  /**
   * Estado explícito da leitura. Quando definido, sobrepõe `support` e o número:
   * "ok" → mostra valor; "stale" → mostra valor + "há Xs"; "timeout"/"no-data"/"unsupported" → estado.
   * NÃO inventar valores ausentes — regra inegociável do módulo OBD.
   */
  state?: ObdReadingState;
  /** Idade da última leitura ok (ms). Usado para renderizar "há Xs" em estado "stale" ou "ok". */
  ageMs?: number | null;
}

interface Props {
  metricKey: string;
  data?: MetricValue;
  onClickReplace?: () => void;
  onClickStar?: () => void;
  starred?: boolean;
  size?: "sm" | "md" | "lg";
  /** Estado de suporte do PID na ECU conectada (vindo do PID Discovery SAE J1979). */
  support?: "unknown" | "supported" | "unsupported";
}

const STATUS_COLOR: Record<string, string> = {
  good: "#22c55e",
  warn: "#f59e0b",
  bad: "#ef4444",
  neutral: "var(--obd-fg, #18181b)",
};

const STATE_META: Record<Exclude<ObdReadingState, "ok">, { label: string; hint: string; Icon: typeof AlarmClock }> = {
  "no-data": { label: "Aguardando", hint: "PID consultado, ECU ainda não devolveu valor.", Icon: CircleDashed },
  "timeout": { label: "Timeout", hint: "ECU não respondeu nas últimas tentativas.", Icon: WifiOff },
  "stale": { label: "Defasado", hint: "Última leitura há mais de 8 s — pode não refletir o estado atual.", Icon: AlarmClock },
  "unsupported": { label: "Não suportado", hint: "A ECU deste veículo não respondeu a este PID no PID Discovery (SAE J1979).", Icon: WifiOff },
};

export function MetricCard({
  metricKey, data, onClickReplace, onClickStar, starred, size = "md", support = "unknown",
}: Props) {
  const m = getMetric(metricKey);
  if (!m) {
    return (
      <button
        onClick={onClickReplace}
        className="rounded-3xl p-4 text-center transition-colors aspect-square flex flex-col items-center justify-center"
        style={{ border: "2px dashed var(--obd-border, #e4e4e7)", background: "color-mix(in oklab, var(--obd-surface, #ffffff) 82%, transparent)" }}
      >
        <span className="text-[10px] uppercase tracking-[0.2em] font-black" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>Vazio</span>
        <span className="text-[11px] mt-1" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>toque para escolher</span>
      </button>
    );
  }
  const Icon = m.icon;
  const value = data?.value;
  const unit = data?.unit ?? m.unit;
  const status = data?.status ?? "neutral";
  const valueTextSize = size === "lg" ? "text-4xl" : size === "sm" ? "text-xl" : "text-2xl";

  // Estado efetivo: prioriza `data.state` (engine) e cai para `support` (discovery).
  const effectiveState: ObdReadingState =
    data?.state
    ?? (support === "unsupported" ? "unsupported" : (value == null || value === "" ? "no-data" : "ok"));
  const isOk = effectiveState === "ok";
  const meta = !isOk ? STATE_META[effectiveState] : null;


  return (
    <div
      className="rounded-3xl p-4 relative group"
      style={{
        background: "color-mix(in oklab, var(--obd-surface, #ffffff) 94%, transparent)",
        border: "1px solid var(--obd-border, #f4f4f5)",
        boxShadow: "0 18px 44px -30px rgba(34,197,94,.5), inset 0 1px 0 rgba(255,255,255,.05)",
      }}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: m.color + "15", color: m.color }}
          >
            <Icon className="w-4 h-4" />
          </div>
          {m.formula && (
            <Popover>
              <PopoverTrigger asChild>
                <button
                  onClick={(e) => e.stopPropagation()}
                  className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-white/10 transition"
                  aria-label="Como esse valor é calculado"
                  title="Como esse valor é calculado"
                  style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="w-72 text-xs leading-relaxed">
                <p className="font-semibold mb-1 text-sm">{m.label} — como é calculado</p>
                <p className="text-muted-foreground">{m.formula}</p>
              </PopoverContent>
            </Popover>
          )}
        </div>
        <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
          {onClickStar && (
            <button
              onClick={(e) => { e.stopPropagation(); onClickStar(); }}
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/5"
              aria-label="Adicionar ao painel"
            >
              <Star className={`w-3.5 h-3.5 ${starred ? "fill-amber-400 text-amber-400" : "text-zinc-300"}`} />
            </button>
          )}
          {onClickReplace && (
            <button
              onClick={(e) => { e.stopPropagation(); onClickReplace(); }}
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/5"
              aria-label="Trocar mostrador"
            >
              <MoreHorizontal className="w-4 h-4 text-zinc-400" />
            </button>
          )}
        </div>
      </div>
      <p className="text-[10px] uppercase tracking-[0.18em] font-black mb-0.5" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>
        {m.shortLabel ?? m.label}
      </p>
      {!isOk && meta ? (
        <>
          <div className="flex items-center gap-1.5" title={meta.hint}>
            <meta.Icon className="w-3.5 h-3.5" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }} />
            <span
              className={`${size === "lg" ? "text-base" : "text-sm"} font-black uppercase tracking-[0.15em]`}
              style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}
            >
              {meta.label}
            </span>
          </div>
          <p className="text-[10px] mt-1" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>
            {effectiveState === "unsupported"
              ? `ECU não respondeu ao PID ${m.pid ?? ""}`.trim()
              : effectiveState === "stale" && data?.ageMs != null
                ? `Último valor ${formatAge(data.ageMs)}${value != null && value !== "" ? `: ${value}${unit ? " " + unit : ""}` : ""}`
                : meta.hint}
          </p>
        </>
      ) : (
        <>
          <div className="flex items-baseline gap-1">
            <span className={`${valueTextSize} font-black tabular-nums`} style={{ color: STATUS_COLOR[status], textShadow: status === "neutral" ? "none" : `0 0 10px ${STATUS_COLOR[status]}55` }}>
              {value == null || value === "" ? "—" : value}
            </span>
            {unit && value != null && value !== "" && <span className="text-xs" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>{unit}</span>}
          </div>
          {data?.note && <p className="text-[10px] mt-1" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>{data.note}</p>}
        </>
      )}
    </div>
  );
}
