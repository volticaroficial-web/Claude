// Painel pessoal: mostradores favoritados pelo usuário, tela cheia.
// Compartilha o shell visual VoltiCar OBD2 (dark/light) com a página principal.
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Bell, Plus, SlidersHorizontal, X, Gauge } from "lucide-react";
import { useUserVehicles } from "@/hooks/use-garage";
import { supabase } from "@/integrations/supabase/client";
import { getObdPreferences, saveObdPreferences } from "@/lib/obd-customization.functions";
import { computeBatteryHealth } from "@/lib/obd-intelligence.functions";
import { computeHealthScore } from "@/lib/obd-ai.functions";
import { detectPowertrain } from "@/lib/obd-powertrain";
import { defaultOverviewCards, getMetric } from "@/lib/obd-metrics-catalog";
import { MetricCard, type MetricValue } from "@/components/obd-pro/metric-card";
import { MetricPicker } from "@/components/obd-pro/metric-picker";
import { useObdSupportedPids } from "@/hooks/use-obd-supported-pids";
import { Button } from "@/components/ui/button";
import { ObdThemeProvider } from "@/components/obd-pro/obd-theme-provider";
import { ObdModeToggle } from "@/components/obd-pro/mode-toggle";
import { ObdConnectCard } from "@/components/obd-pro/obd-connect-card";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";

type ObdLiveReading = { value?: number | null; unit?: string };
type ObdLiveStorageSnapshot = { ts?: number; vehicleId?: number | null; pids?: Record<string, ObdLiveReading>; snapshot?: Record<string, ObdLiveReading> };

function snapshotBelongsToVehicle(snapshotVehicleId: number | null | undefined, vehicleId: number) {
  return snapshotVehicleId === undefined || snapshotVehicleId === null || Number(snapshotVehicleId) === vehicleId;
}

function readStoredLiveSnapshot(vehicleId: number): ObdLiveStorageSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("volticar-obd-live");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ObdLiveStorageSnapshot;
    if (!snapshotBelongsToVehicle(parsed.vehicleId, vehicleId)) return null;
    if (parsed.ts && Date.now() - parsed.ts > 15000) return null;
    return parsed;
  } catch { return null; }
}

function normalizePidSnapshot(snap: Record<string, ObdLiveReading> | null | undefined) {
  if (!snap) return {};
  const next: Record<string, { value?: number; unit?: string }> = {};
  for (const [pid, reading] of Object.entries(snap)) {
    if (typeof reading.value === "number") next[pid] = { value: reading.value, unit: reading.unit };
  }
  return next;
}

export default function ObdPainelPage() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd_/painel" });
  const vehicleId = Number(params.id);
  return (
    <ObdThemeProvider vehicleId={vehicleId}>
      <ObdPainelInner />
    </ObdThemeProvider>
  );
}

function ObdPainelInner() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd_/painel" });
  const navigate = useNavigate();
  const vehicleId = Number(params.id);
  const { data: vehicles } = useUserVehicles();
  const row = vehicles?.find((v) => v.vehicle.id === vehicleId);
  const powertrain = detectPowertrain({
    modelText: row?.vehicle.modelText,
    brandText: row?.vehicle.brandText,
    versionName: row?.version?.name,
    batteryKwh: row?.version?.batteryKwh,
    motorKw: row?.version?.motorKw,
    rangeKm: row?.version?.rangeKm,
  });

  const [keys, setKeys] = useState<string[]>([]);
  const [values, setValues] = useState<Record<string, MetricValue>>({});
  const obdSupport = useObdSupportedPids();
  const [livePids, setLivePids] = useState<Record<string, { value?: number; unit?: string }>>({});
  const [picking, setPicking] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!vehicleId) return;
    getObdPreferences({ data: { vehicleId } })
      .then((p) => {
        setKeys(p?.dashboard_cards?.length ? p.dashboard_cards : defaultOverviewCards(powertrain.type).slice(0, 4));
        setLoaded(true);
      })
      .catch(() => { setKeys(defaultOverviewCards(powertrain.type).slice(0, 4)); setLoaded(true); });
  }, [vehicleId, powertrain.type]);

  useEffect(() => {
    const apply = (incoming: ObdLiveStorageSnapshot | null | undefined) => {
      if (!incoming || !snapshotBelongsToVehicle(incoming.vehicleId, vehicleId)) return;
      const normalized = normalizePidSnapshot(incoming.snapshot ?? incoming.pids ?? null);
      if (Object.keys(normalized).length === 0) return;
      setLivePids((prev) => ({ ...prev, ...normalized }));
    };
    apply(readStoredLiveSnapshot(vehicleId));
    const onLive = (ev: Event) => apply((ev as CustomEvent<ObdLiveStorageSnapshot>).detail);
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== "volticar-obd-live" || !ev.newValue) return;
      apply(readStoredLiveSnapshot(vehicleId));
    };
    window.addEventListener("obd:live", onLive);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("obd:live", onLive);
      window.removeEventListener("storage", onStorage);
    };
  }, [vehicleId]);

  // Resolve valores dinâmicos
  useEffect(() => {
    if (!vehicleId || keys.length === 0) return;
    let cancel = false;
    (async () => {
      const [bat, health, lastSession] = await Promise.all([
        computeBatteryHealth({ data: { vehicleId } }).catch(() => null),
        computeHealthScore({ data: { vehicleId } }).catch(() => null),
        supabase.from("obd_sessions").select("summary").eq("user_vehicle_id", vehicleId)
          .order("started_at", { ascending: false }).limit(1).maybeSingle()
          .then(({ data }) => data),
      ]);
      const summary = (lastSession?.summary ?? {}) as Record<string, { value?: number; unit?: string }>;
      if (cancel) return;
      const next: Record<string, MetricValue> = {};
      for (const k of keys) {
        const m = getMetric(k);
        if (!m) continue;
        if (m.source === "pid" && m.pid) {
          const p = livePids[m.pid] ?? summary[m.pid];
          next[k] = { value: p?.value ?? null, unit: p?.unit ?? m.unit };
        } else if (m.derivedFrom === "battery" && bat) {
          next[k] = { value: (bat as unknown as Record<string, number>)[m.derivedField ?? ""] ?? null };
        } else if (m.derivedFrom === "health" && health) {
          next[k] = { value: (health as unknown as Record<string, number>)[m.derivedField ?? ""] ?? null };
        } else if (m.derivedFrom === "vehicle" && row) {
          if (m.derivedField === "currentKm") next[k] = { value: row.vehicle.currentKm };
          if (m.derivedField === "rangeKm") next[k] = { value: row.version?.rangeKm ?? null };
        } else {
          next[k] = { value: null };
        }
      }
      setValues(next);
    })();
    return () => { cancel = true; };
  }, [vehicleId, keys, row, livePids]);

  const replaceAt = async (idx: number, newKey: string) => {
    const next = [...keys]; next[idx] = newKey; setKeys(next);
    await saveObdPreferences({ data: { vehicleId, dashboard_cards: next } });
    toast.success("Painel atualizado.");
  };

  const [pickIdx, setPickIdx] = useState<number | null>(null);
  const [customizerOpen, setCustomizerOpen] = useState(false);

  const removeAt = async (idx: number) => {
    const next = keys.filter((_, i) => i !== idx);
    setKeys(next);
    await saveObdPreferences({ data: { vehicleId, dashboard_cards: next } });
    toast.success("Mostrador removido.");
  };

  const addMetric = () => {
    const nextIndex = keys.length;
    setPickIdx(nextIndex);
    setKeys((prev) => [...prev, ""]);
    setPicking(true);
  };

  return (
    <div
      className="min-h-screen obd-app-shell"
      style={{ background: "var(--obd-bg)", color: "var(--obd-fg)" }}
    >
      <header
        className="sticky top-0 z-40 obd-bar"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >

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
            <span
              className="font-black tracking-[0.18em] leading-none"
              style={{ color: "#22c55e", fontSize: "18px", textShadow: "0 0 18px rgba(34,197,94,0.65), 0 0 36px rgba(34,197,94,0.35)", fontFamily: "'Orbitron', 'Rajdhani', system-ui, sans-serif" }}
            >
              VoltiCar OBD2
            </span>
            <span className="text-[9px] font-black tracking-[0.16em] mt-1 truncate max-w-[58vw]" style={{ color: "var(--obd-fg-muted)" }}>
              MEU PAINEL · {row ? `${row.vehicle.brandText ?? ""} ${row.vehicle.modelText ?? ""}`.trim() : "Veículo"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate({ to: "/garagem/veiculo/$id/obd/mostradores", params: { id: String(vehicleId) } })}
              aria-label="Mostradores"
              className="w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition"
              style={{ background: "rgba(34,197,94,.14)", border: "1px solid #22c55e90", color: "#22c55e", boxShadow: "0 0 16px -4px rgba(34,197,94,.85)" }}
            >
              <Plus className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ to: "/garagem/veiculo/$id/obd/alertas", params: { id: String(vehicleId) } })}
              aria-label="Alertas"
              className="relative w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition"
              style={{ background: "color-mix(in oklab, var(--obd-surface) 80%, transparent)", border: "1px solid var(--obd-border)", color: "var(--obd-fg)" }}
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full" style={{ background: "#22c55e", boxShadow: "0 0 8px #22c55e" }} />
            </button>
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              aria-label="Customizar painel"
              className="w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition"
              style={{ background: "rgba(34,197,94,.12)", border: "1px solid #22c55e70", color: "#22c55e", boxShadow: "0 0 16px -6px rgba(34,197,94,.85)" }}
            >
              <SlidersHorizontal className="w-5 h-5" />
            </button>
            <ObdModeToggle className="hidden" />
          </div>
        </div>
      </header>


      <main className="px-4 pt-4 pb-12 obd-unified">
        <div className="mb-4">
          <ObdConnectCard vehicleId={vehicleId} />
        </div>
        {!loaded ? (
          <div className="text-center py-20 text-zinc-400 text-sm">Carregando painel...</div>
        ) : keys.length === 0 ? (
          <div className="obd-neon-panel rounded-[28px] p-8 text-center">
            <p className="text-sm font-black mb-3">Seu painel está vazio.</p>
            <Button onClick={addMetric}>
              <Plus className="w-4 h-4 mr-1" /> Adicionar mostrador
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              {keys.filter(Boolean).map((k, i) => {
                const def = getMetric(k);
                return (
                  <MetricCard
                    key={`${k}-${i}`}
                    metricKey={k}
                    data={values[k]}
                    onClickReplace={() => { setPickIdx(i); setPicking(true); }}
                    size="md"
                    support={obdSupport.classify(def?.pid)}
                  />
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <button
                type="button"
                onClick={addMetric}
                className="rounded-3xl p-4 text-left active:scale-[.99] transition"
                style={{ background: "rgba(34,197,94,.1)", border: "1px dashed #22c55e80", color: "#22c55e" }}
              >
                <Plus className="w-5 h-5 mb-2" />
                <span className="block text-sm font-black">Adicionar mostrador</span>
                <span className="block text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>Customizável pelo usuário.</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomizerOpen(true)}
                className="rounded-3xl p-4 text-left active:scale-[.99] transition"
                style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)", color: "var(--obd-fg)" }}
              >
                <SlidersHorizontal className="w-5 h-5 mb-2" style={{ color: "#22c55e" }} />
                <span className="block text-sm font-black">Organizar painel</span>
                <span className="block text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>Trocar ou remover cards.</span>
              </button>
            </div>
          </>
        )}
      </main>

      <MetricPicker
        open={picking}
        onOpenChange={(v) => { setPicking(v); if (!v && pickIdx != null) { setKeys((prev) => prev[pickIdx] === "" ? prev.filter((_, i) => i !== pickIdx) : prev); } }}
        powertrain={powertrain.type}
        currentKey={pickIdx != null ? keys[pickIdx] : undefined}
        onSelect={(key) => { if (pickIdx != null) replaceAt(pickIdx, key); }}
        title="Adicionar ao Painel"
        supportedPids={obdSupport.supported}
        supportKnown={obdSupport.ready}
      />

      <AnimatePresence>
        {customizerOpen && (
          <motion.div className="fixed inset-0 z-50 flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button className="absolute inset-0" style={{ background: "rgba(0,0,0,.7)" }} aria-label="Fechar customização" onClick={() => setCustomizerOpen(false)} />
            <motion.div
              initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }}
              className="relative w-full max-w-md rounded-t-[32px] p-5"
              style={{ background: "var(--obd-bg)", border: "1px solid var(--obd-border)", boxShadow: "0 -24px 80px rgba(0,0,0,.55)" }}
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.26em] font-black obd-neon-text">Customização</p>
                  <h3 className="text-xl font-black">Meu painel</h3>
                </div>
                <button type="button" onClick={() => setCustomizerOpen(false)} className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1 scrollbar-hide">
                {keys.filter(Boolean).map((k, i) => {
                  const metric = getMetric(k);
                  const Icon = metric?.icon ?? Gauge;
                  return (
                    <div key={`${k}-${i}-panel-custom`} className="rounded-2xl p-3 flex items-center gap-3" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
                      <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: `${metric?.color ?? "#22c55e"}18`, color: metric?.color ?? "#22c55e" }}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-black truncate">{metric?.label ?? k}</p>
                        <p className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>Este card aparece no painel.</p>
                      </div>
                      <button type="button" onClick={() => { setPickIdx(i); setPicking(true); }} className="text-[10px] font-black px-3 py-2 rounded-xl" style={{ color: "#22c55e", border: "1px solid #22c55e70" }}>TROCAR</button>
                      <button type="button" onClick={() => removeAt(i)} className="text-[10px] font-black px-3 py-2 rounded-xl" style={{ color: "#ef4444", border: "1px solid rgba(239,68,68,.45)" }}>REMOVER</button>
                    </div>
                  );
                })}
                <button type="button" onClick={addMetric} className="w-full rounded-2xl p-4 text-left active:scale-[.99] transition" style={{ background: "rgba(34,197,94,.1)", border: "1px dashed #22c55e80", color: "#22c55e" }}>
                  <span className="text-sm font-black">Adicionar novo mostrador</span>
                  <span className="block text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>Escolha qualquer métrica compatível com o veículo.</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
