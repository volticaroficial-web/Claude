// Mini-player flutuante estilo PiP — maior, redimensionável e configurável.
// O usuário escolhe até 2 mostradores e o tamanho (S/M/G). Arrastável e
// sempre por cima dos demais conteúdos. No nativo Android pode ser
// promovido a overlay sobre outros apps (SYSTEM_ALERT_WINDOW).
import { useEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { X, Maximize2, Activity, Settings2, Minus, Plus } from "lucide-react";
import { useMiniPlayerStore, type MiniPlayerSize } from "@/lib/obd-mini-player-store";
import { METRICS_CATALOG } from "@/lib/obd-metrics-catalog";

const SIZE: Record<MiniPlayerSize, { w: number; metricH: number; valuePx: number; labelPx: number }> = {
  sm: { w: 160, metricH: 56, valuePx: 22, labelPx: 9 },
  md: { w: 220, metricH: 76, valuePx: 30, labelPx: 10 },
  lg: { w: 300, metricH: 104, valuePx: 42, labelPx: 11 },
};

export function FloatingMiniPlayer() {
  const {
    visible, metrics, vehicleId, size, position,
    setPosition, setSize, setMetrics, hide,
  } = useMiniPlayerStore();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const dragRef = useRef<{ ox: number; oy: number; sx: number; sy: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);

  const onObdPage = pathname.includes("/obd");
  const shouldRender = visible && !onObdPage && vehicleId !== null && metrics.length > 0;

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      const nx = e.clientX - dragRef.current.ox + dragRef.current.sx;
      const ny = e.clientY - dragRef.current.oy + dragRef.current.sy;
      const w = SIZE[size].w;
      const maxX = window.innerWidth - w - 8;
      const maxY = window.innerHeight - 120;
      setPosition({
        x: Math.max(8, Math.min(maxX, nx)),
        y: Math.max(8, Math.min(maxY, ny)),
      });
    };
    const onUp = () => setDragging(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [dragging, setPosition, size]);

  if (!shouldRender) return null;

  const startDrag = (e: React.PointerEvent) => {
    dragRef.current = { ox: e.clientX, oy: e.clientY, sx: position.x, sy: position.y };
    setDragging(true);
  };

  const openObd = () => {
    if (vehicleId === null) return;
    navigate({
      to: "/garagem/veiculo/$id/obd",
      params: { id: String(vehicleId) },
    });
  };

  const cycleSize = () => {
    setSize(size === "sm" ? "md" : size === "md" ? "lg" : "sm");
  };

  const dims = SIZE[size];

  return (
    <div
      role="dialog"
      aria-label="Mini player OBD"
      style={{
        position: "fixed",
        left: position.x,
        top: position.y,
        zIndex: 9999,
        touchAction: "none",
        width: dims.w,
      }}
      className="select-none"
    >
      <div className="rounded-2xl shadow-2xl border backdrop-blur-xl bg-zinc-900/95 text-white border-white/10 overflow-hidden">
        {/* Header — arraste */}
        <div
          onPointerDown={startDrag}
          className="px-2.5 py-1.5 flex items-center justify-between cursor-grab active:cursor-grabbing bg-white/5"
        >
          <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-1">
            <Activity className="w-2.5 h-2.5 animate-pulse" />
            OBD LIVE
          </span>
          <div className="flex items-center gap-0.5">
            <button
              onClick={cycleSize}
              aria-label="Tamanho"
              title={`Tamanho (${size.toUpperCase()})`}
              className="p-1 rounded hover:bg-white/10"
            >
              {size === "lg" ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
            </button>
            <button
              onClick={() => setConfigOpen((v) => !v)}
              aria-label="Configurar"
              className="p-1 rounded hover:bg-white/10"
            >
              <Settings2 className="w-3 h-3" />
            </button>
            <button
              onClick={openObd}
              aria-label="Abrir OBD"
              className="p-1 rounded hover:bg-white/10"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
            <button
              onClick={hide}
              aria-label="Fechar mini player"
              className="p-1 rounded hover:bg-white/10"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Mostradores */}
        <button onClick={openObd} className="w-full grid grid-cols-1 divide-y divide-white/5">
          {metrics.map((m, i) => (
            <div
              key={`${m.key}-${i}`}
              className="px-3 py-2 text-left"
              style={{ minHeight: dims.metricH }}
            >
              <p
                className="uppercase tracking-wider text-zinc-400 font-semibold leading-tight"
                style={{ fontSize: dims.labelPx }}
              >
                {m.label}
              </p>
              <p
                className="font-bold tabular-nums leading-tight mt-0.5"
                style={{ color: m.color ?? "#22d3ee", fontSize: dims.valuePx }}
              >
                {m.value}
              </p>
            </div>
          ))}
        </button>

        {/* Painel de configuração inline */}
        {configOpen && (
          <ConfigPanel
            currentKeys={metrics.map((m) => m.key)}
            onChange={(keys) => {
              const next = keys.slice(0, 2).map((k) => {
                const existing = metrics.find((m) => m.key === k);
                if (existing) return existing;
                const def = METRICS_CATALOG.find((m) => m.key === k);
                return {
                  key: k,
                  label: def?.shortLabel ?? def?.label ?? k,
                  value: "—",
                  color: def?.color,
                };
              });
              setMetrics(next);
            }}
            currentSize={size}
            onSize={setSize}
          />
        )}
      </div>
    </div>
  );
}

function ConfigPanel({
  currentKeys, onChange, currentSize, onSize,
}: {
  currentKeys: string[];
  onChange: (keys: string[]) => void;
  currentSize: MiniPlayerSize;
  onSize: (s: MiniPlayerSize) => void;
}) {
  const toggle = (key: string) => {
    if (currentKeys.includes(key)) {
      onChange(currentKeys.filter((k) => k !== key));
    } else if (currentKeys.length < 2) {
      onChange([...currentKeys, key]);
    } else {
      // substitui o último
      onChange([currentKeys[0], key]);
    }
  };
  return (
    <div className="border-t border-white/10 bg-black/30 p-2 max-h-64 overflow-y-auto">
      <p className="text-[9px] uppercase tracking-widest text-zinc-400 font-bold px-1 mb-1.5">
        Tamanho
      </p>
      <div className="grid grid-cols-3 gap-1 mb-2.5">
        {(["sm", "md", "lg"] as MiniPlayerSize[]).map((s) => (
          <button
            key={s}
            onClick={() => onSize(s)}
            className={`text-[10px] py-1 rounded font-bold uppercase tracking-wider ${
              currentSize === s ? "bg-emerald-500 text-black" : "bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            {s === "sm" ? "P" : s === "md" ? "M" : "G"}
          </button>
        ))}
      </div>
      <p className="text-[9px] uppercase tracking-widest text-zinc-400 font-bold px-1 mb-1.5">
        Mostradores ({currentKeys.length}/2)
      </p>
      <div className="grid grid-cols-1 gap-0.5">
        {METRICS_CATALOG.slice(0, 14).map((m) => {
          const active = currentKeys.includes(m.key);
          return (
            <button
              key={m.key}
              onClick={() => toggle(m.key)}
              className={`flex items-center gap-2 px-2 py-1.5 rounded text-left text-[11px] ${
                active ? "bg-white/10" : "hover:bg-white/5"
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ background: m.color }}
              />
              <span className="flex-1 truncate text-zinc-200">{m.label}</span>
              {active && <span className="text-[9px] text-emerald-400 font-bold">ON</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
