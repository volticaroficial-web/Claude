// Página dedicada de Mostradores — usuário adiciona quantos quiser,
// cada um em qualquer estilo de visualização. Persistido por veículo.
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Plus, Shuffle, X, Maximize2, Minimize2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useUserVehicles } from "@/hooks/use-garage";
import { supabase } from "@/integrations/supabase/client";
import { ObdThemeProvider } from "@/components/obd-pro/obd-theme-provider";
import { detectPowertrain } from "@/lib/obd-powertrain";
import { getMetric, METRICS_CATALOG } from "@/lib/obd-metrics-catalog";
import { computeBatteryHealth } from "@/lib/obd-intelligence.functions";
import { computeHealthScore } from "@/lib/obd-ai.functions";
import { MetricPicker } from "@/components/obd-pro/metric-picker";
import { useObdSupportedPids } from "@/hooks/use-obd-supported-pids";
import { GaugeRenderer } from "@/components/obd-pro/gauge-renderer";
import { ObdConnectCard } from "@/components/obd-pro/obd-connect-card";
import {
  subscribeObdLive,
  getObdLiveSnapshot,
  type ObdLiveValue,
} from "@/lib/obd/live-session";
import {
  getCustomGauges, saveCustomGauges,
  type CustomGauge, type CustomGaugeStyle,
} from "@/lib/obd-customization.functions";

function pidsFromSnapshot(pids: Record<string, ObdLiveValue>): Record<string, { value?: number; unit?: string }> {
  const next: Record<string, { value?: number; unit?: string }> = {};
  for (const [pid, reading] of Object.entries(pids ?? {})) {
    if (typeof reading?.value === "number" && Number.isFinite(reading.value)) {
      next[pid.toUpperCase()] = { value: reading.value, unit: reading.unit };
    }
  }
  return next;
}

const STYLES: { key: CustomGaugeStyle; label: string; desc: string }[] = [
  { key: "big-number", label: "Digital Neon", desc: "Número grande estilo painel digital" },
  { key: "analog", label: "Analógico", desc: "Ponteiro circular tipo velocímetro" },
  { key: "donut", label: "Donut", desc: "Anel preenchido com valor central" },
  { key: "bar-h", label: "Barra Horizontal", desc: "Barra de progresso com mín/máx" },
  { key: "bar-v", label: "Barra Vertical", desc: "Termômetro vertical" },
  { key: "led-bar", label: "LED Bar", desc: "Segmentos coloridos estilo painel automotivo" },
  { key: "sparkline", label: "Gráfico de Linha", desc: "Tendência recente do valor" },
  { key: "area", label: "Gráfico de Área", desc: "Histórico com preenchimento" },
];

export default function ObdMostradoresPage() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd_/mostradores" });
  const vehicleId = Number(params.id);
  return (
    <ObdThemeProvider vehicleId={vehicleId}>
      <Inner />
    </ObdThemeProvider>
  );
}

function Inner() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd_/mostradores" });
  const navigate = useNavigate();
  const vehicleId = Number(params.id);
  const { data: vehicles } = useUserVehicles();
  const row = vehicles?.find((v) => v.vehicle.id === vehicleId);
  const obdSupport = useObdSupportedPids();
  const powertrain = detectPowertrain({
    modelText: row?.vehicle.modelText,
    brandText: row?.vehicle.brandText,
    versionName: row?.version?.name,
    batteryKwh: row?.version?.batteryKwh,
    motorKw: row?.version?.motorKw,
    rangeKm: row?.version?.rangeKm,
  });

  const [gauges, setGauges] = useState<CustomGauge[]>([]);
  const [livePids, setLivePids] = useState<Record<string, { value?: number; unit?: string }>>({});
  const [asyncData, setAsyncData] = useState<{
    lastSummary: Record<string, { value?: number; unit?: string }>;
    histories: Record<string, number[]>;
    battery: Record<string, number> | null;
    health: Record<string, number> | null;
  }>({ lastSummary: {}, histories: {}, battery: null, health: null });
  const [loaded, setLoaded] = useState(false);

  // wizard state
  const [pickMetricOpen, setPickMetricOpen] = useState(false);
  const [pendingMetric, setPendingMetric] = useState<string | null>(null);
  const [styleSheetOpen, setStyleSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fullscreenId, setFullscreenId] = useState<string | null>(null);

  useEffect(() => {
    if (!vehicleId) return;
    getCustomGauges({ data: { vehicleId } })
      .then((g) => { setGauges(g); setLoaded(true); })
      .catch(() => { setGauges([]); setLoaded(true); });
  }, [vehicleId]);

  // Pré-seleção via ?pid=XXXX vindo do Dashboard: abre direto o wizard
  // de estilo com a métrica correspondente já escolhida.
  useEffect(() => {
    if (!loaded || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const pidParam = url.searchParams.get("pid");
    if (!pidParam) return;
    const pid = pidParam.toUpperCase();
    const metric = METRICS_CATALOG.find((m) => m.pid?.toUpperCase() === pid);
    if (!metric) return;
    setEditingId(null);
    setPendingMetric(metric.key);
    setStyleSheetOpen(true);
    // limpa o query param para não reabrir em recarregamentos
    url.searchParams.delete("pid");
    window.history.replaceState({}, "", url.pathname + (url.search || "") + url.hash);
  }, [loaded]);

  useEffect(() => {
    // Hidrata com o snapshot atual e assina o stream ao vivo do engine OBD.
    // Evita depender de eventos DOM / localStorage (que sofriam corrida com o
    // efeito assíncrono de DB e resultavam em "SEM DADOS" mesmo com leitura ativa).
    const initial = getObdLiveSnapshot();
    setLivePids(pidsFromSnapshot(initial.pids));
    const off = subscribeObdLive(({ snapshot }) => {
      setLivePids(pidsFromSnapshot(snapshot.pids));
    });
    return () => { off(); };
  }, [vehicleId]);

  // Carrega dados assíncronos (sessões, bateria, health) UMA vez por
  // vehicleId/gauges/row. NÃO depende de livePids para não re-buscar a cada
  // tick de PID — o que causava corrida e mantinha `values` vazio.
  useEffect(() => {
    if (!vehicleId || gauges.length === 0) return;
    let cancel = false;
    (async () => {
      const [bat, health, sessionsRes] = await Promise.all([
        computeBatteryHealth({ data: { vehicleId } }).catch(() => null),
        computeHealthScore({ data: { vehicleId } }).catch(() => null),
        supabase.from("obd_sessions").select("summary, started_at").eq("user_vehicle_id", vehicleId).order("started_at", { ascending: false }).limit(10),
      ]);
      if (cancel) return;
      const sessions = sessionsRes.data ?? [];
      const lastSummary = (sessions[0]?.summary ?? {}) as Record<string, { value?: number; unit?: string }>;

      // Pré-computa histórico por PID + por métrica derivada uma vez.
      const histories: Record<string, number[]> = {};
      const uniqueMetrics = Array.from(new Set(gauges.map((g) => g.metricKey)));
      for (const k of uniqueMetrics) {
        const m = getMetric(k);
        if (!m) continue;
        const arr: number[] = [];
        if (m.source === "pid" && m.pid) {
          for (const s of sessions.slice().reverse()) {
            const sp = (s.summary as Record<string, { value?: number }> | null)?.[m.pid];
            if (typeof sp?.value === "number") arr.push(sp.value);
          }
        } else if (m.derivedFrom === "live" && typeof m.computeLive === "function") {
          for (const s of sessions.slice().reverse()) {
            const summary = (s.summary as Record<string, { value?: number }> | null) ?? {};
            const nums: Record<string, number> = {};
            for (const [pid, r] of Object.entries(summary)) {
              if (typeof r?.value === "number") nums[pid.toUpperCase()] = r.value;
            }
            const hv = m.computeLive(nums);
            if (typeof hv === "number" && Number.isFinite(hv)) arr.push(hv);
          }
        }
        histories[k] = arr;
      }
      setAsyncData({
        lastSummary,
        histories,
        battery: (bat as Record<string, number> | null) ?? null,
        health: (health as Record<string, number> | null) ?? null,
      });
    })();
    return () => { cancel = true; };
  }, [vehicleId, gauges, row]);

  // Deriva valores exibidos a cada render — livePids muda ~a cada 200-500ms
  // e a UI reflete IMEDIATAMENTE sem re-buscar nada do banco.
  const values = useMemo<Record<string, { value: number | null; unit?: string; history: number[] }>>(() => {
    const next: Record<string, { value: number | null; unit?: string; history: number[] }> = {};
    const uniqueMetrics = Array.from(new Set(gauges.map((g) => g.metricKey)));
    for (const k of uniqueMetrics) {
      const m = getMetric(k);
      if (!m) continue;
      let v: number | null = null;
      let unit: string | undefined = m.unit;
      const history = asyncData.histories[k] ?? [];
      if (m.source === "pid" && m.pid) {
        const key = m.pid.toUpperCase();
        const p = livePids[key] ?? asyncData.lastSummary[m.pid];
        v = typeof p?.value === "number" ? p.value : null;
        unit = p?.unit ?? m.unit;
      } else if (m.derivedFrom === "live" && typeof m.computeLive === "function") {
        const liveNums: Record<string, number> = {};
        for (const [pid, reading] of Object.entries(livePids)) {
          if (typeof reading?.value === "number") liveNums[pid.toUpperCase()] = reading.value;
        }
        const computed = m.computeLive(liveNums);
        v = typeof computed === "number" && Number.isFinite(computed) ? computed : null;
      } else if (m.derivedFrom === "battery" && asyncData.battery) {
        v = asyncData.battery[m.derivedField ?? ""] ?? null;
      } else if (m.derivedFrom === "health" && asyncData.health) {
        v = asyncData.health[m.derivedField ?? ""] ?? null;
      } else if (m.derivedFrom === "vehicle" && row) {
        if (m.derivedField === "currentKm") v = row.vehicle.currentKm ?? null;
        if (m.derivedField === "rangeKm") v = row.version?.rangeKm ?? null;
      }
      next[k] = { value: v, unit, history };
    }
    return next;
  }, [gauges, livePids, asyncData, row]);

  const persist = async (next: CustomGauge[]) => {
    setGauges(next);
    await saveCustomGauges({ data: { vehicleId, gauges: next } }).catch(() => toast.error("Falha ao salvar"));
  };

  const handlePickMetric = () => { setEditingId(null); setPendingMetric(null); setPickMetricOpen(true); };
  const handleSelectMetric = (key: string) => {
    setPendingMetric(key);
    setPickMetricOpen(false);
    setStyleSheetOpen(true);
  };
  const handlePickStyle = async (style: CustomGaugeStyle) => {
    setStyleSheetOpen(false);
    if (editingId) {
      const next = gauges.map((g) => g.id === editingId ? { ...g, style, ...(pendingMetric ? { metricKey: pendingMetric } : {}) } : g);
      await persist(next);
      toast.success("Mostrador atualizado.");
    } else if (pendingMetric) {
      const newGauge: CustomGauge = {
        id: `g_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        metricKey: pendingMetric, style, size: "1x1",
      };
      await persist([...gauges, newGauge]);
      toast.success("Mostrador adicionado.");
    }
    setEditingId(null); setPendingMetric(null);
  };

  const removeGauge = async (id: string) => {
    await persist(gauges.filter((g) => g.id !== id));
    toast.success("Removido.");
  };
  const toggleSize = async (id: string) => {
    const next = gauges.map((g) => g.id === id
      ? { ...g, size: g.size === "1x1" ? "2x1" : g.size === "2x1" ? "2x2" : "1x1" as const }
      : g);
    await persist(next as CustomGauge[]);
  };
  const cycleStyle = async (id: string) => {
    const next = gauges.map((g) => {
      if (g.id !== id) return g;
      const idx = STYLES.findIndex((s) => s.key === g.style);
      return { ...g, style: STYLES[(idx + 1) % STYLES.length].key };
    });
    await persist(next);
  };
  const editGauge = (id: string) => {
    const g = gauges.find((x) => x.id === id);
    if (!g) return;
    setEditingId(id); setPendingMetric(g.metricKey); setStyleSheetOpen(true);
  };

  const sizeClass = (size: CustomGauge["size"]) =>
    size === "2x2" ? "col-span-2 row-span-2 min-h-[300px]" :
    size === "2x1" ? "col-span-2 min-h-[160px]" :
    "min-h-[160px]";

  return (
    <div className="min-h-screen obd-app-shell" style={{ background: "var(--obd-bg)", color: "var(--obd-fg)" }}>
      <header className="sticky top-0 z-40 obd-bar" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div className="px-4 pt-3 pb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <button
            onClick={() => navigate({ to: "/garagem/veiculo/$id/obd", params: { id: String(vehicleId) } })}
            className="w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition"
            style={{ background: "color-mix(in oklab, var(--obd-surface) 80%, transparent)", border: "1px solid var(--obd-border)", color: "var(--obd-fg)" }}
            aria-label="Voltar"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex flex-col items-center justify-center min-w-0">
            <span className="font-black tracking-[0.18em] leading-none" style={{
              color: "#22c55e", fontSize: "18px",
              textShadow: "0 0 18px rgba(34,197,94,0.65), 0 0 36px rgba(34,197,94,0.35)",
              fontFamily: "'Orbitron', 'Rajdhani', system-ui, sans-serif",
            }}>VoltiCar OBD2</span>
            <span className="text-[9px] font-black tracking-[0.16em] mt-1 truncate max-w-[58vw]" style={{ color: "var(--obd-fg-muted)" }}>
              MOSTRADORES · {row ? `${row.vehicle.brandText ?? ""} ${row.vehicle.modelText ?? ""}`.trim() : "Veículo"}
            </span>
          </div>
          <button
            type="button"
            onClick={handlePickMetric}
            aria-label="Adicionar mostrador"
            className="w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition"
            style={{ background: "rgba(34,197,94,.14)", border: "1px solid #22c55e90", color: "#22c55e", boxShadow: "0 0 18px -4px rgba(34,197,94,.85)" }}
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="px-4 pt-4 pb-28 obd-unified">
        <div className="mb-4">
          <ObdConnectCard vehicleId={vehicleId} />
        </div>
        {!loaded ? (
          <div className="text-center py-20 text-zinc-400 text-sm">Carregando mostradores...</div>
        ) : gauges.length === 0 ? (
          <EmptyState onAdd={handlePickMetric} />
        ) : (
          <div className="grid grid-cols-2 auto-rows-[160px] gap-3">
            {gauges.map((g) => {
              const data = values[g.metricKey];
              return (
                <motion.div
                  key={g.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                  className={`relative rounded-3xl p-3 ${sizeClass(g.size)} cursor-pointer active:scale-[.98] transition`}
                  style={{
                    background: "color-mix(in oklab, var(--obd-surface) 94%, transparent)",
                    border: "1px solid var(--obd-border)",
                    boxShadow: "0 18px 44px -30px rgba(34,197,94,.5), inset 0 1px 0 rgba(255,255,255,.05)",
                    overflow: "hidden",
                  }}
                  onClick={() => setFullscreenId(g.id)}
                >
                  <GaugeRenderer
                    metricKey={g.metricKey}
                    style={g.style}
                    value={data?.value ?? null}
                    unit={data?.unit}
                    history={data?.history ?? []}
                    title={g.title}
                  />
                  {/* X sempre visível */}
                  <button
                    onClick={(e) => { e.stopPropagation(); removeGauge(g.id); }}
                    title="Fechar mostrador"
                    aria-label="Fechar mostrador"
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full flex items-center justify-center active:scale-90 transition z-10"
                    style={{ background: "rgba(239,68,68,.92)", color: "#fff", boxShadow: "0 4px 12px rgba(239,68,68,.5)" }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  {/* Controles auxiliares (canto inferior) */}
                  <div className="absolute bottom-1.5 right-1.5 flex gap-1 opacity-70">
                    <button onClick={(e) => { e.stopPropagation(); cycleStyle(g.id); }} title="Trocar estilo" className="w-6 h-6 rounded-md flex items-center justify-center" style={{ background: "rgba(255,255,255,.08)", color: "#22c55e" }}>
                      <Shuffle className="w-3 h-3" />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); toggleSize(g.id); }} title="Redimensionar" className="w-6 h-6 rounded-md flex items-center justify-center" style={{ background: "rgba(255,255,255,.08)", color: "#22c55e" }}>
                      {g.size === "2x2" ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); editGauge(g.id); }} title="Editar métrica/estilo" className="w-6 h-6 rounded-md flex items-center justify-center text-[9px] font-black" style={{ background: "rgba(255,255,255,.08)", color: "#22c55e" }}>
                      ED
                    </button>
                  </div>
                </motion.div>
              );
            })}
            <button
              type="button"
              onClick={handlePickMetric}
              className="rounded-3xl flex flex-col items-center justify-center gap-2 active:scale-[.99] transition min-h-[160px]"
              style={{ background: "rgba(34,197,94,.08)", border: "1px dashed #22c55e80", color: "#22c55e" }}
            >
              <Plus className="w-7 h-7" />
              <span className="text-xs font-black tracking-wider">ADICIONAR</span>
            </button>
          </div>
        )}
      </main>

      {/* Modal fullscreen do mostrador */}
      <AnimatePresence>
        {fullscreenId && (() => {
          const g = gauges.find((x) => x.id === fullscreenId);
          if (!g) return null;
          const data = values[g.metricKey];
          return (
            <motion.div
              className="fixed inset-0 z-[60] flex flex-col"
              style={{ background: "var(--obd-bg)" }}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            >
              <div className="flex items-center justify-between px-4 pt-4 pb-2">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.24em] font-black" style={{ color: "#22c55e" }}>Mostrador em tela cheia</p>
                  <p className="text-[12px] font-black truncate" style={{ color: "var(--obd-fg-muted)" }}>{getMetric(g.metricKey)?.label}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFullscreenId(null)}
                  aria-label="Fechar tela cheia"
                  className="w-12 h-12 rounded-2xl flex items-center justify-center active:scale-95"
                  style={{ background: "rgba(239,68,68,.18)", border: "1px solid rgba(239,68,68,.6)", color: "#ef4444" }}
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="w-full h-full max-w-[640px] max-h-[640px] rounded-[32px] p-6"
                  style={{ background: "color-mix(in oklab, var(--obd-surface) 94%, transparent)", border: "1px solid var(--obd-border)", boxShadow: "0 0 60px -20px rgba(34,197,94,.5)" }}>
                  <GaugeRenderer
                    metricKey={g.metricKey}
                    style={g.style}
                    value={data?.value ?? null}
                    unit={data?.unit}
                    history={data?.history ?? []}
                    title={g.title}
                  />
                </div>
              </div>
              <div className="flex items-center justify-center gap-2 pb-6">
                <button onClick={() => cycleStyle(g.id)} className="px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5" style={{ background: "rgba(34,197,94,.12)", color: "#22c55e", border: "1px solid #22c55e60" }}>
                  <Shuffle className="w-3.5 h-3.5" /> Trocar estilo
                </button>
                <button onClick={() => editGauge(g.id)} className="px-4 py-2 rounded-xl text-xs font-black" style={{ background: "rgba(255,255,255,.06)", color: "var(--obd-fg)", border: "1px solid var(--obd-border)" }}>
                  Editar
                </button>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>


      {/* FAB extra para mobile */}
      {gauges.length > 0 && (
        <button
          type="button"
          onClick={handlePickMetric}
          aria-label="Adicionar mostrador"
          className="fixed bottom-6 right-6 z-30 w-14 h-14 rounded-full flex items-center justify-center active:scale-95 transition"
          style={{ background: "#22c55e", color: "#0a0f0c", boxShadow: "0 0 24px rgba(34,197,94,.85), 0 8px 24px rgba(0,0,0,.5)" }}
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      <MetricPicker
        open={pickMetricOpen}
        onOpenChange={setPickMetricOpen}
        powertrain={powertrain.type}
        onSelect={handleSelectMetric}
        title={editingId ? "Trocar métrica" : "Escolher métrica"}
        supportedPids={obdSupport.supported}
        supportKnown={obdSupport.ready}
        activeKeys={gauges.map((g) => g.metricKey)}
      />

      <StyleSheet
        open={styleSheetOpen}
        onOpenChange={(o) => { setStyleSheetOpen(o); if (!o) { setEditingId(null); setPendingMetric(null); } }}
        metricKey={pendingMetric}
        onPick={handlePickStyle}
      />
    </div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  const sample = useMemo(() => METRICS_CATALOG.slice(0, 4), []);
  return (
    <div className="rounded-[28px] p-6 text-center" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
      <div className="mx-auto w-16 h-16 rounded-2xl flex items-center justify-center mb-4" style={{ background: "rgba(34,197,94,.15)", boxShadow: "0 0 24px rgba(34,197,94,.4)" }}>
        <Plus className="w-8 h-8" style={{ color: "#22c55e" }} />
      </div>
      <h2 className="text-lg font-black mb-1">Monte seu painel de mostradores</h2>
      <p className="text-xs mb-5" style={{ color: "var(--obd-fg-muted)" }}>
        Escolha qualquer dado do seu veículo e visualize do jeito que preferir: digital, analógico, barras, gráficos e mais.
      </p>
      <div className="grid grid-cols-4 gap-2 mb-5">
        {sample.map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.key} className="rounded-xl p-2 flex flex-col items-center gap-1" style={{ background: `${m.color}12`, border: `1px solid ${m.color}30` }}>
              <Icon className="w-4 h-4" style={{ color: m.color }} />
              <span className="text-[9px] font-black truncate w-full text-center" style={{ color: "var(--obd-fg-muted)" }}>{m.shortLabel ?? m.label}</span>
            </div>
          );
        })}
      </div>
      <button onClick={onAdd} className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-sm" style={{ background: "#22c55e", color: "#0a0f0c", boxShadow: "0 0 18px rgba(34,197,94,.7)" }}>
        <Plus className="w-4 h-4" /> Adicionar primeiro mostrador
      </button>
    </div>
  );
}

function StyleSheet({ open, onOpenChange, metricKey, onPick }: {
  open: boolean; onOpenChange: (v: boolean) => void;
  metricKey: string | null; onPick: (s: CustomGaugeStyle) => void;
}) {
  const m = metricKey ? getMetric(metricKey) : null;
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button className="absolute inset-0" style={{ background: "rgba(0,0,0,.7)" }} aria-label="Fechar" onClick={() => onOpenChange(false)} />
          <motion.div
            initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }}
            className="relative w-full max-w-md rounded-t-[32px] p-5 max-h-[80vh] overflow-y-auto"
            style={{ background: "var(--obd-bg)", border: "1px solid var(--obd-border)", boxShadow: "0 -24px 80px rgba(0,0,0,.55)" }}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.26em] font-black" style={{ color: "#22c55e" }}>Estilo do mostrador</p>
                <h3 className="text-xl font-black truncate">{m?.label ?? "Métrica"}</h3>
              </div>
              <button type="button" onClick={() => onOpenChange(false)} className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {STYLES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => onPick(s.key)}
                  className="rounded-2xl p-3 text-left active:scale-[.97] transition"
                  style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}
                >
                  <p className="text-sm font-black" style={{ color: "#22c55e" }}>{s.label}</p>
                  <p className="text-[10px] mt-1" style={{ color: "var(--obd-fg-muted)" }}>{s.desc}</p>
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
