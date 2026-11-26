import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Zap, Battery, Activity, Thermometer, Gauge, Leaf,
  LayoutDashboard, Bell, Fuel, Plus, FileText,
  Menu, AlertTriangle, CalendarDays, Flame, Wrench,
  SlidersHorizontal, X, Beaker, ShieldCheck,
} from "lucide-react";
import { SessionDetailModal } from "@/components/obd-pro/session-detail-modal";
import { ObdThemeProvider } from "@/components/obd-pro/obd-theme-provider";
import { ObdModeToggle, isObdDark } from "@/components/obd-pro/mode-toggle";
import { useObdTheme } from "@/components/obd-pro/obd-theme-provider";
import { VehicleStageFixed, type StageHotspotInfo } from "@/components/obd-pro/vehicle-stage-fixed";
import { useObdWakeLock } from "@/hooks/use-obd-wake-lock";
import {
  ResponsiveContainer, LineChart, Line, Tooltip,
} from "recharts";

import { Button } from "@/components/ui/button";
import { useUserVehicles } from "@/hooks/use-garage";
import { ObdAdapterPrompt } from "@/components/obd-buy-adapter";
import { supabase } from "@/integrations/supabase/client";
import { computeHealthScore, type HealthScore } from "@/lib/obd-ai.functions";
import { computeBatteryHealth, type BatteryHealth } from "@/lib/obd-intelligence.functions";
import { seedObdDemo, clearObdDemo } from "@/lib/obd-demo.functions";
import { detectPowertrain, type PowertrainInfo } from "@/lib/obd-powertrain";
import { defaultOverviewCards, getMetric } from "@/lib/obd-metrics-catalog";
import { getObdPreferences, saveObdPreferences } from "@/lib/obd-customization.functions";
import { MetricCard, type MetricValue } from "@/components/obd-pro/metric-card";
import { MetricPicker } from "@/components/obd-pro/metric-picker";
import { DiagnosticAiCard, DiagnosticChatPanel } from "@/components/obd-pro/diagnostic-extras";
import { RawLogCard } from "@/components/obd-pro/raw-log-card";
import { TelemetryHistoryCard } from "@/components/obd-pro/telemetry-history-card";
import { SessionComparisonCard } from "@/components/obd-pro/session-comparison-card";
import { BaselineAlertsCard } from "@/components/obd-pro/baseline-alerts-card";
import { PredictiveMaintenanceCard } from "@/components/obd-pro/predictive-maintenance-card";
import { HealthScoreCard } from "@/components/obd-pro/health-score-card";
import { ObdTimelineCard } from "@/components/obd-pro/timeline-card";
import { SohDetectionCard } from "@/components/obd-pro/soh-detection-card";
import { AppLockButton, AppLockBanner } from "@/components/obd-pro/app-lock-button";
import { ObdConnectCard } from "@/components/obd-pro/obd-connect-card";
import { CockpitShell } from "@/components/obd-cockpit/cockpit-shell";
import { ObdOverviewShell } from "@/components/obd-pro/obd-overview-shell";
import {
  getObdConnection, subscribeObdStatus, subscribeObdIdentification,
  type Elm327Connection, type ObdVehicleIdentification,
} from "@/lib/obd/live-session";
import { useObdSupportedPids } from "@/hooks/use-obd-supported-pids";
import obdDefaultVehicle from "@/assets/obd-default-vehicle.png";
import { NewsroomTicker } from "@/components/obd-newsroom";

// =====================================================================
// VoltiCar OBD2 Mobile — visual fiel ao mockup (header neon + chips + FAB + nav 5 itens)
// =====================================================================

type TabKey = "overview" | "system" | "bms" | "achievements" | "workshop";

// Bottom nav 5 itens (espelhando mockup)
const TABS: { key: TabKey; label: string; icon: typeof Zap }[] = [
  { key: "overview",     label: "Dashboard",   icon: Gauge },
  { key: "system",       label: "Diagnóstico", icon: AlertTriangle },
  { key: "bms",          label: "Live Data",   icon: Battery },
  { key: "achievements", label: "Histórico",   icon: CalendarDays },
  { key: "workshop",     label: "Oficina",     icon: Wrench },
];

// Chips de subsistema (abaixo dos cards)
type ChipKey = "engine" | "battery" | "live";
const SUB_CHIPS: { key: ChipKey; label: string; icon: typeof Zap; color: string }[] = [
  { key: "engine",  label: "Motor",    icon: Flame,    color: "#22c55e" },
  { key: "battery", label: "Bateria",  icon: Battery,  color: "#22c55e" },
  { key: "live",    label: "OBD Live", icon: Activity, color: "#22d3ee" },
];

import { ObdBootSplash } from "@/components/obd-pro/obd-splash";
import { ConnectionInstructions } from "@/components/obd-pro/connection-instructions";
import { VehicleIdentificationCard } from "@/components/obd-pro/vehicle-identification-card";
import { DtcCenterCard } from "@/components/obd-pro/dtc-center-card";
import { BatteryHealthPanel } from "@/components/obd-pro/battery-health-panel";
import { ObdLiveSharePanel } from "@/components/obd-live-share-panel";

import { playAlertSound, type AlertSound } from "@/lib/audio-alert";
import { useDemoState } from "@/lib/obd-demo-store";

type ObdConnState = "disconnected" | "connecting" | "connected";
type ObdPidSnapshot = Record<string, { value?: number | null; unit?: string; label?: string; ts?: number }>;
type UiPidSnapshot = Record<string, { value?: number; unit?: string }>;
type ObdLiveStorageSnapshot = { ts?: number; vehicleId?: number | null; pids?: ObdPidSnapshot; snapshot?: ObdPidSnapshot };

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

function useLivePidValues(vehicleId: number) {
  const [values, setValues] = useState<UiPidSnapshot>({});
  const [lastLiveAt, setLastLiveAt] = useState<number | null>(null);

  useEffect(() => {
    const apply = (incoming: ObdLiveStorageSnapshot | null | undefined) => {
      if (!incoming || !snapshotBelongsToVehicle(incoming.vehicleId, vehicleId)) return;
      const normalized = normalizePidSnapshot(incoming.snapshot ?? incoming.pids ?? null);
      if (!normalized) return;
      setValues((prev) => ({ ...prev, ...normalized }));
      setLastLiveAt(incoming.ts ?? Date.now());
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

  return { values, lastLiveAt };
}

function normalizePidSnapshot(snap: ObdPidSnapshot | null | undefined): UiPidSnapshot | null {
  if (!snap) return null;
  const next: UiPidSnapshot = {};
  for (const [pid, reading] of Object.entries(snap)) {
    next[pid] = {
      value: typeof reading.value === "number" ? reading.value : undefined,
      unit: reading.unit,
    };
  }
  return next;
}

function readObdConnState(): ObdConnState {
  if (typeof window === "undefined") return "disconnected";
  const v = window.localStorage.getItem("volticar-obd-status");
  return v === "connected" || v === "connecting" ? v : "disconnected";
}
function ConnectionStatusPill() {
  const [state, setState] = useState<ObdConnState>(readObdConnState());
  useEffect(() => {
    const refresh = () => setState(readObdConnState());
    window.addEventListener("storage", refresh);
    window.addEventListener("obd:status", refresh);
    const id = window.setInterval(refresh, 2000);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("obd:status", refresh); window.clearInterval(id); };
  }, []);
  const cfg = state === "connected"
    ? { label: "Conectado", color: "#22c55e", dot: "#22c55e" }
    : state === "connecting"
      ? { label: "Conectando", color: "#f59e0b", dot: "#f59e0b" }
      : { label: "Desconectado", color: "#71717a", dot: "#a1a1aa" };
  return (
    <div
      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold"
      style={{ background: "color-mix(in oklab, var(--obd-surface) 80%, transparent)", border: `1px solid ${cfg.color}55`, color: cfg.color }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{
          background: cfg.dot,
          boxShadow: state !== "disconnected" ? `0 0 8px ${cfg.dot}` : "none",
          animation: state === "connecting" ? "pulse 1s infinite" : "none",
        }}
      />
      {cfg.label}
    </div>
  );
}

function ConnectionStatusCard({ vehicleId }: { vehicleId: number }) {
  const [state, setState] = useState<ObdConnState>(readObdConnState());
  const [demo] = useDemoState();
  const { lastLiveAt } = useLivePidValues(vehicleId);
  useEffect(() => {
    const refresh = () => setState(readObdConnState());
    window.addEventListener("storage", refresh);
    window.addEventListener("obd:status", refresh);
    const id = window.setInterval(refresh, 2000);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("obd:status", refresh); window.clearInterval(id); };
  }, []);
  const effective: ObdConnState = demo.enabled ? "connected" : state;
  const cfg = effective === "connected"
    ? { label: demo.enabled ? "Demo ao vivo (admin)" : "Conectado", color: "#22c55e", desc: lastLiveAt ? `Última leitura ${Math.max(0, Math.round((Date.now() - lastLiveAt) / 1000))}s atrás` : "Aguardando primeira leitura do ELM327" }
    : effective === "connecting"
      ? { label: "Conectando", color: "#f59e0b", desc: "Pareando com o dongle Bluetooth…" }
      : { label: "Desconectado", color: "#71717a", desc: "Toque em Conectar para iniciar a leitura" };
  return (
    <div className="rounded-2xl p-3 flex items-center gap-3"
      style={{
        background: "color-mix(in oklab, var(--obd-surface) 88%, transparent)",
        border: `1px solid ${cfg.color}55`,
      }}>
      <span className="w-3 h-3 rounded-full shrink-0"
        style={{
          background: cfg.color,
          boxShadow: effective !== "disconnected" ? `0 0 12px ${cfg.color}` : "none",
          animation: effective === "connecting" ? "pulse 1s infinite" : "none",
        }} />
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-black tracking-[0.16em]" style={{ color: cfg.color }}>{cfg.label.toUpperCase()}</p>
        <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>{cfg.desc}</p>
      </div>
    </div>
  );
}


export default function ObdProMobile() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd" });
  const vehicleId = params?.id ? Number(params.id) : null;
  return (
    <ObdThemeProvider vehicleId={vehicleId}>
      <ObdBootSplash />
      <ObdProMobileInner />
    </ObdThemeProvider>
  );
}

function ObdProMobileInner() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd" });
  const navigate = useNavigate();
  const vehicleId = params?.id ? Number(params.id) : null;
  const { data: vehicles } = useUserVehicles();
  const row = vehicles?.find((v) => v.vehicle.id === vehicleId);
  useObdWakeLock(true);

  const powertrain: PowertrainInfo = useMemo(() => detectPowertrain({
    modelText: row?.vehicle.modelText,
    brandText: row?.vehicle.brandText,
    versionName: row?.version?.name,
    batteryKwh: row?.version?.batteryKwh,
    motorKw: row?.version?.motorKw,
    rangeKm: row?.version?.rangeKm,
  }), [row]);

  const [tab, setTab] = useState<TabKey>("overview");
  const [score, setScore] = useState<HealthScore | null>(null);
  const [battery, setBattery] = useState<BatteryHealth | null>(null);
  const [demoBusy, setDemoBusy] = useState<"seed" | "clear" | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!vehicleId) return;
    computeHealthScore({ data: { vehicleId } }).then(setScore).catch(() => {});
    computeBatteryHealth({ data: { vehicleId } }).then(setBattery).catch(() => {});
  }, [vehicleId, refreshKey]);

  // Conexão automática: tenta reabrir uma sessão OBD2 já autorizada,
  // sem disparar prompt do navegador. Cobre Web Serial (USB/OTG) e BLE
  // quando o navegador expõe getDevices().
  useEffect(() => {
    if (!vehicleId) return;
    let cancelled = false;
    (async () => {
      try {
        const { attemptObdAutoReconnect, getObdStatus, startObdAutoReconnectWatcher } = await import("@/lib/obd/live-session");
        if (cancelled) return;
        startObdAutoReconnectWatcher();
        if (getObdStatus() === "connected") return;
        // Só tenta auto-reconectar se o usuário já autorizou antes
        const had = typeof window !== "undefined" && window.localStorage.getItem("volticar-obd-autoconnect") === "1";
        if (!had) return;
        const t = toast.loading("Reconectando ao ELM327...", { description: "Tentando reabrir a última sessão autorizada" });
        const ok = await attemptObdAutoReconnect({ vehicleId });
        toast.dismiss(t);
        if (ok) toast.success("OBD2 reconectado");
        else toast.message("Não foi possível reconectar automaticamente", { description: "Toque em Conectar para parear novamente." });
      } catch { /* silencioso */ }
    })();
    return () => { cancelled = true; };
  }, [vehicleId]);

  // Eventos de alerta reais (obd_alert_events) para este veículo:
  // - badge do sino reflete eventos não reconhecidos (acknowledged=false)
  // - som/toast disparam ao chegar um novo evento via realtime
  const [unackedAlerts, setUnackedAlerts] = useState(0);
  useEffect(() => {
    if (!vehicleId) return;
    let cancelled = false;

    (async () => {
      const { count } = await supabase
        .from("obd_alert_events")
        .select("id", { count: "exact", head: true })
        .eq("vehicle_id", vehicleId)
        .eq("acknowledged", false);
      if (!cancelled) setUnackedAlerts(count ?? 0);
    })();

    const channel = supabase
      .channel(`obd-alerts-${vehicleId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "obd_alert_events", filter: `vehicle_id=eq.${vehicleId}` },
        async (payload) => {
          const ev = payload.new as { alert_id?: string; metric?: string; value?: number; threshold?: number };
          setUnackedAlerts((n) => n + 1);
          // Busca a regra para saber som/label (event não carrega esses campos).
          let label = ev?.metric ? `Alerta: ${ev.metric}` : "Novo alerta OBD disparado";
          let audible = false;
          let kind: AlertSound = "beep";
          if (ev?.alert_id) {
            const { data: rule } = await supabase
              .from("obd_alerts")
              .select("label, audible, sound_type")
              .eq("id", ev.alert_id)
              .maybeSingle();
            if (rule) {
              label = rule.label ?? label;
              audible = Boolean(rule.audible);
              kind = (rule.sound_type as AlertSound | null) ?? "beep";
            }
          }
          if (audible) playAlertSound(kind, label);
          toast.warning(label, {
            description: ev && ev.value != null && ev.threshold != null
              ? `Valor ${ev.value} ultrapassou o limite ${ev.threshold}`
              : undefined,
          });
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [vehicleId]);


  const handleSeed = async () => {
    if (!vehicleId) return;
    setDemoBusy("seed");
    try {
      const r = await seedObdDemo({ data: { vehicleId } });
      toast.success(`Demo: ${r.sessions} sessões, ${r.trips} viagens`);
      setRefreshKey((k) => k + 1);
    } catch (e) {
      toast.error("Falha: " + (e instanceof Error ? e.message : "erro"));
    } finally { setDemoBusy(null); }
  };
  const handleClear = async () => {
    if (!vehicleId) return;
    if (!confirm("Remover dados de demonstração?")) return;
    setDemoBusy("clear");
    try {
      await clearObdDemo({ data: { vehicleId } });
      toast.success("Limpo.");
      setRefreshKey((k) => k + 1);
    } catch (e) {
      toast.error("Falha: " + (e instanceof Error ? e.message : "erro"));
    } finally { setDemoBusy(null); }
  };

  if (!vehicleId) {
    return <div className="p-8 text-center text-zinc-500">Veículo não encontrado.</div>;
  }

  return (
    <div
      className="min-h-screen obd-app-shell relative"
      style={{
        background: "var(--obd-bg)",
        backgroundImage: "var(--obd-bg-overlay)",
        color: "var(--obd-fg)",
        fontFamily: "var(--obd-font)",
      }}
    >
      {/* Top app bar — Vidro fosco: glass blur, chips circulares iOS, título sans clean */}
      <header
        className="sticky top-0 z-40 obd-bar"
        style={{
          borderBottom: "1px solid var(--obd-border)",
          paddingTop: "env(safe-area-inset-top, 0px)",
        }}
      >

        <AppLockBanner path={`/garagem/veiculo/${vehicleId}/obd`} />
        <div className="px-4 pt-3 pb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <button
            onClick={() => navigate({ to: "/garagem/veiculo/$id", params: { id: String(vehicleId) } })}
            className="w-10 h-10 flex items-center justify-center active:scale-95 transition"
            style={{
              background: "var(--obd-surface)",
              border: "1px solid var(--obd-border)",
              color: "var(--obd-fg)",
              borderRadius: 999,
              backdropFilter: "blur(20px)",
            }}
            aria-label="Menu"
          >
            <Menu className="w-[18px] h-[18px]" strokeWidth={1.8} />
          </button>

          <div className="flex flex-col items-center justify-center gap-0.5">
            <span
              className="leading-none"
              style={{
                color: "var(--obd-fg-dim)",
                fontSize: "10px",
                letterSpacing: "0.04em",
                fontFamily: "var(--obd-font)",
                fontWeight: 500,
              }}
            >
              VoltiCar
            </span>
            <span
              className="leading-tight"
              style={{
                color: "var(--obd-fg)",
                fontSize: "17px",
                fontFamily: "var(--obd-font)",
                fontWeight: 600,
                letterSpacing: "-0.02em",
              }}
            >
              OBD2 Scanner
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <AppLockButton path={`/garagem/veiculo/${vehicleId}/obd`} label="OBD Scanner" />
            {[
              { icon: Plus,             label: "Adicionar mostrador", to: "mostradores" as const },
              { icon: Bell,             label: "Alertas",             to: "alertas" as const, badge: unackedAlerts },
              { icon: LayoutDashboard,  label: "Meu painel",          to: "painel" as const },
            ].map(({ icon: Icon, label, to, badge }) => (
              <button
                key={to}
                type="button"
                onClick={() => navigate({ to: `/garagem/veiculo/$id/obd/${to}`, params: { id: String(vehicleId) } })}
                aria-label={label}
                className="relative w-10 h-10 flex items-center justify-center active:scale-95 transition"
                style={{
                  background: "var(--obd-surface)",
                  border: "1px solid var(--obd-border)",
                  color: "var(--obd-fg)",
                  borderRadius: 999,
                  backdropFilter: "blur(20px)",
                }}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
                {badge && badge > 0 ? (
                  <span
                    className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 text-[9px] font-semibold flex items-center justify-center"
                    style={{
                      background: "var(--obd-bad)",
                      color: "#fff",
                      borderRadius: 999,
                      fontFamily: "var(--obd-font)",
                      boxShadow: "0 0 8px rgba(255,69,58,0.5)",
                    }}
                  >
                    {badge > 99 ? "99+" : badge}
                  </span>
                ) : null}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate({ to: "/garagem/veiculo/$id/obd/laudo-pre-compra", params: { id: String(vehicleId) } })}
              aria-label="Laudo pré-compra"
              title="Laudo pré-compra (usado)"
              className="w-10 h-10 flex items-center justify-center active:scale-95 transition"
              style={{
                background: "var(--obd-surface)",
                border: "1px solid var(--obd-border)",
                color: "var(--obd-fg)",
                borderRadius: 999,
                backdropFilter: "blur(20px)",
              }}
            >
              <ShieldCheck className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => navigate({ to: "/garagem/veiculo/$id/obd/laboratorio", params: { id: String(vehicleId) } })}
              aria-label="Laboratório"
              title="Laboratório (experimental)"
              className="w-10 h-10 flex items-center justify-center active:scale-95 transition"
              style={{
                background: "color-mix(in oklab, var(--obd-accent) 22%, transparent)",
                border: "1px solid color-mix(in oklab, var(--obd-accent) 60%, transparent)",
                color: "var(--obd-accent-2)",
                borderRadius: 999,
                backdropFilter: "blur(20px)",
              }}
            >
              <Beaker className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </button>
            <ObdModeToggle className="hidden" />
          </div>
        </div>
        <NewsroomLiveTicker vehicleId={vehicleId} />
      </header>

      <main className="px-4 pt-4 pb-28">
        <AnimatePresence mode="wait">
          <motion.div
            className="obd-unified"
            key={`${tab}-${refreshKey}`}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {tab === "overview"     && <OverviewTab vehicleId={vehicleId} powertrain={powertrain} score={score} battery={battery} row={row} />}
            {tab === "system"       && <SystemTab vehicleId={vehicleId} powertrain={powertrain} />}
            {tab === "bms"          && <BmsTab vehicleId={vehicleId} battery={battery} row={row} />}
            {tab === "achievements" && <HistoryTab vehicleId={vehicleId} />}
            {tab === "workshop"     && <WorkshopTab vehicleId={vehicleId} onSeed={handleSeed} onClear={handleClear} demoBusy={demoBusy} />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom nav — Vidro fosco: glass blur flutuante, ativo com pílula azul iOS */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 obd-bar"
        style={{
          borderTop: "1px solid var(--obd-border)",
          paddingBottom: "max(env(safe-area-inset-bottom), 8px)",
          paddingTop: "8px",
        }}

      >
        <div className="flex items-stretch justify-between px-2 gap-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className="relative flex-1 flex flex-col items-center justify-center gap-1 py-2 active:scale-95 transition"
                style={{
                  background: active
                    ? "color-mix(in oklab, var(--obd-accent) 18%, transparent)"
                    : "transparent",
                  border: active
                    ? "1px solid color-mix(in oklab, var(--obd-accent) 45%, transparent)"
                    : "1px solid transparent",
                  borderRadius: 14,
                }}
              >
                <Icon
                  className="w-[20px] h-[20px]"
                  strokeWidth={active ? 2.2 : 1.8}
                  style={{ color: active ? "var(--obd-accent-2)" : "var(--obd-fg-muted)" }}
                />
                <span
                  className="text-[10px]"
                  style={{
                    color: active ? "var(--obd-accent-2)" : "var(--obd-fg-muted)",
                    fontFamily: "var(--obd-font)",
                    fontWeight: active ? 600 : 500,
                    letterSpacing: "-0.01em",
                  }}
                >
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

    </div>
  );
}

/** Ticker rolante de PIDs vivos abaixo do header (estilo Bloomberg). */
function NewsroomLiveTicker({ vehicleId }: { vehicleId: number }) {
  const { values } = useLivePidValues(vehicleId);
  const status = readObdConnState();

  const fmt = (n?: number, digits = 0) =>
    typeof n === "number" && Number.isFinite(n) ? n.toFixed(digits) : "—";

  const items: Array<{ label: string; value: string; tone?: "good" | "warn" | "bad" | "neutral" }> = [
    { label: "STATUS", value: status === "connected" ? "ONLINE" : status === "connecting" ? "LINK…" : "OFFLINE",
      tone: status === "connected" ? "good" : status === "connecting" ? "warn" : "bad" },
    { label: "RPM", value: fmt(values["010C"]?.value) },
    { label: "VEL", value: `${fmt(values["010D"]?.value)} KM/H` },
    { label: "TEMP", value: `${fmt(values["0105"]?.value)} °C` },
    { label: "CARGA", value: `${fmt(values["0104"]?.value)} %` },
    { label: "MAP", value: `${fmt(values["010B"]?.value)} KPA` },
    { label: "MAF", value: `${fmt(values["0110"]?.value, 1)} G/S` },
    { label: "AVANÇO", value: `${fmt(values["010E"]?.value, 1)}°` },
    { label: "AR", value: `${fmt(values["010F"]?.value)} °C` },
    { label: "COMBUSTÍVEL", value: `${fmt(values["012F"]?.value)} %` },
    { label: "BAT", value: `${fmt(values["0142"]?.value, 1)} V` },
  ];

  return <NewsroomTicker items={items} />;
}




// =====================================================================
// TAB 1 — VISÃO GERAL (destaques + cards customizáveis)
// =====================================================================
function OverviewTab({ vehicleId, powertrain, score, battery, row }: {
  vehicleId: number;
  powertrain: PowertrainInfo;
  score: HealthScore | null;
  battery: BatteryHealth | null;
  row: ReturnType<typeof useUserVehicles>["data"] extends Array<infer R> | undefined ? R | undefined : never;
}) {
  // ============================================================
  // OverviewTab v2 — Cockpit "Mono Grid" customizável.
  // Substituiu o painel poluído anterior (anéis + cards verticais
  // + hotspots) por um esqueleto sóbrio onde o usuário arrasta os
  // blocos que quer ver. As outras abas (Diagnóstico, Live Data,
  // Histórico, Oficina) seguem inalteradas.
  // ============================================================
  const [realSummary, setRealSummary] = useState<Record<string, { value?: number; unit?: string }>>({});
  const [activeDtcs, setActiveDtcs] = useState<string[]>([]);
  const [connection, setConnection] = useState<Elm327Connection | null>(() => getObdConnection());
  const [ident, setIdent] = useState<ObdVehicleIdentification | null>(null);
  const { values: liveValues } = useLivePidValues(vehicleId);
  useObdSupportedPids();
  const [demo] = useDemoState();

  // Snapshot consolidado: real + live + demo (quando ligado).
  const values = useMemo(() => {
    const merged: Record<string, { value?: number | null; unit?: string }> = { ...realSummary, ...liveValues };
    if (!demo.enabled) return merged;
    return {
      ...merged,
      "010C": { value: demo.rpm, unit: "rpm" },
      "010D": { value: demo.speed, unit: "km/h" },
      "0105": { value: demo.coolantTemp, unit: "°C" },
      "0142": { value: demo.voltage, unit: "V" },
      "0104": { value: demo.engineLoad, unit: "%" },
      "010F": { value: demo.intakeTemp, unit: "°C" },
      "0111": { value: demo.throttle, unit: "%" },
      "012F": { value: demo.fuelLevel, unit: "%" },
    };
  }, [realSummary, liveValues, demo]);

  // Última sessão do veículo (summary + dtcs).
  useEffect(() => {
    supabase.from("obd_sessions")
      .select("summary, dtcs")
      .eq("user_vehicle_id", vehicleId)
      .order("started_at", { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => {
        setRealSummary((data?.summary as Record<string, { value?: number; unit?: string }>) ?? {});
        const dtcs = (data?.dtcs as unknown) ?? null;
        if (Array.isArray(dtcs)) setActiveDtcs(dtcs.filter((d): d is string => typeof d === "string"));
        else setActiveDtcs([]);
      });
  }, [vehicleId]);

  // Conexão ELM327 (estado vivo).
  useEffect(() => {
    const off = subscribeObdStatus((_state, conn) => setConnection(conn));
    return () => { off(); };
  }, []);

  // Identificação (VIN via Mode 09).
  useEffect(() => {
    const off = subscribeObdIdentification((i) => setIdent(i));
    return () => { off(); };
  }, []);

  const vehicleName = row
    ? `${row.vehicle.brandText ?? ""} ${row.vehicle.modelText ?? ""}`.trim() || "Meu veículo"
    : "Veículo";

  const ctx = useMemo(() => ({
    values,
    healthScore: score?.score ?? null,
    batterySoh: battery?.healthPercent ?? null,
    activeDtcs,
    vin: ident?.vin ?? null,
    vehicleName,
    connection: {
      connected: !!connection,
      deviceName: connection?.deviceName,
      latencyMs: null as number | null,
    },
    hasEngine: powertrain.hasEngine,
    hasBattery: powertrain.hasBattery,
  }), [values, score, battery, activeDtcs, ident, vehicleName, connection, powertrain]);

  // Evita warning de variável não usada (asset ainda pode ser referenciado por outras abas no futuro).
  void obdDefaultVehicle;

  return (
    <div className="space-y-3">
      {/* Card de conexão original (mantido para preservar fluxo BT/Serial). */}
      <ObdConnectCard vehicleId={vehicleId} />

      {/* Página inicial — estilo "instrument cluster" validado no piloto. */}
      <ObdOverviewShell vehicleId={vehicleId} ctx={ctx} />
    </div>
  );
}

// (BoldMetric removido com a refatoração do OverviewTab para o CockpitShell.)







// =====================================================================
// TAB 2 — DIAGNÓSTICO (mesmo padrão visual do mockup)
// =====================================================================
function SystemTab({ vehicleId, powertrain }: { vehicleId: number; powertrain: PowertrainInfo }) {
  const [trips, setTrips] = useState<Array<{ d: number; c: number; avg: number; max: number }>>([]);
  const [pids, setPids] = useState<Record<string, { value?: number; unit?: string }>>({});
  const { values: liveValues, lastLiveAt } = useLivePidValues(vehicleId);

  useEffect(() => {
    supabase.from("obd_trips")
      .select("distance_km, avg_consumption, avg_speed, max_speed")
      .eq("user_vehicle_id", vehicleId)
      .order("started_at", { ascending: false }).limit(12)
      .then(({ data }) => {
        setTrips((data ?? []).map(t => ({
          d: t.distance_km ?? 0,
          c: t.avg_consumption ?? 0,
          avg: t.avg_speed ?? 0,
          max: t.max_speed ?? 0,
        })));
      });
    supabase.from("obd_sessions").select("summary")
      .eq("user_vehicle_id", vehicleId)
      .order("started_at", { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => setPids((data?.summary as Record<string, { value?: number; unit?: string }>) ?? {}));
  }, [vehicleId]);

  const mergedPids = useMemo(() => ({ ...pids, ...liveValues }), [pids, liveValues]);
  // Só considera viagens com PID real (015E/015B para consumo, 010D para velocidade).
  const consumptionTrips = trips.filter(t => t.c > 0);
  const avgConsumption = consumptionTrips.length
    ? consumptionTrips.reduce((sum, t) => sum + t.c, 0) / consumptionTrips.length
    : 0;
  // Velocidade média real = média ponderada por distância dos avg_speed reais (010D).
  const speedTrips = trips.filter(t => t.avg > 0 && t.d > 0);
  const totalDist = speedTrips.reduce((s, t) => s + t.d, 0);
  const avgSpeed = totalDist > 0
    ? speedTrips.reduce((s, t) => s + t.avg * t.d, 0) / totalDist
    : 0;
  const maxSpeedObserved = trips.reduce((m, t) => Math.max(m, t.max), 0);
  const electric = powertrain.type === "BEV" ? 100 : powertrain.type === "PHEV" ? 65 : powertrain.type === "HEV" ? 40 : 0;
  const combustion = 100 - electric;
  const liveCount = Object.keys(mergedPids).length;

  const PID_META: Record<string, { label: string; cat: string; color: string; unit?: string }> = {
    "010C": { label: "RPM do motor", cat: "Motor", color: "#22c55e", unit: "rpm" },
    "010D": { label: "Velocidade", cat: "Motor", color: "#22d3ee", unit: "km/h" },
    "0111": { label: "Acelerador", cat: "Motor", color: "#f59e0b", unit: "%" },
    "0104": { label: "Carga motor", cat: "Motor", color: "#22c55e", unit: "%" },
    "0105": { label: "Temp. líquido", cat: "Temperatura", color: "#22d3ee", unit: "°C" },
    "010F": { label: "Temp. admissão", cat: "Temperatura", color: "#22d3ee", unit: "°C" },
    "0146": { label: "Temp. externa", cat: "Temperatura", color: "#22d3ee", unit: "°C" },
    "015C": { label: "Temp. bateria", cat: "Bateria / Elétrico", color: "#22d3ee", unit: "°C" },
    "0142": { label: "Tensão da bateria", cat: "Bateria / Elétrico", color: "#22d3ee", unit: "V" },
    "015B": { label: "Estado de carga", cat: "Bateria / Elétrico", color: "#22c55e", unit: "%" },
    "012F": { label: "Combustível", cat: "Consumo / Emissões", color: "#f59e0b", unit: "%" },
    "0110": { label: "MAF", cat: "Consumo / Emissões", color: "#22c55e", unit: "g/s" },
    "010B": { label: "MAP", cat: "Consumo / Emissões", color: "#22c55e", unit: "kPa" },
  };

  type ObdPidRow = { pid: string; label: string; value: number; unit: string; color: string };
  const categories: Record<string, ObdPidRow[]> = {
    "Motor": [],
    "Bateria / Elétrico": [],
    "Temperatura": [],
    "Consumo / Emissões": [],
  };

  Object.entries(mergedPids).forEach(([pid, reading]) => {
    const meta = PID_META[pid];
    if (typeof reading.value !== "number") return;
    const cat = meta?.cat ?? "Motor";
    (categories[cat] ??= []).push({
      pid,
      label: meta?.label ?? `PID ${pid}`,
      value: reading.value,
      unit: reading.unit ?? meta?.unit ?? "",
      color: meta?.color ?? "#22c55e",
    });
  });

  // Fallback removido: sem dados reais → categoria fica vazia ("Aguardando OBD2…").

  return (
    <div className="space-y-4 obd-unified">
      <div className="obd-neon-panel rounded-[28px] p-5 overflow-hidden relative">
        <div className="relative z-10">
          <p className="text-[11px] uppercase tracking-[0.24em] font-black" style={{ color: "var(--obd-fg-muted)" }}>Sistema</p>
          <h2 className="text-3xl font-black tracking-wide mt-1">POWERTRAIN</h2>
          <div className="flex items-center gap-2 mt-3">
            <span className="px-3 py-1 rounded-xl text-sm font-black" style={{ background: "rgba(34,197,94,.15)", color: "#22c55e", border: "1px solid #22c55e60" }}>OK</span>
            <span className="text-[12px] font-bold" style={{ color: "#22c55e" }}>Nenhuma falha detectada</span>
          </div>
          <p className="text-[10px] uppercase tracking-[0.16em] mt-5" style={{ color: "var(--obd-fg-muted)" }}>Última leitura: <span style={{ color: "#22c55e" }}>{lastLiveAt ? `${Math.max(0, Math.round((Date.now() - lastLiveAt) / 1000))}s atrás` : "aguardando"}</span></p>
        </div>
        <PowertrainIllustration powertrain={powertrain} electric={electric} combustion={combustion} />
      </div>

      <HealthScoreCard vehicleId={vehicleId ?? null} />

      <div className="grid grid-cols-4 gap-2">

        <SystemStatus icon={Flame} label="Motor" value={powertrain.hasEngine ? "OK" : "EV"} color="#22c55e" />
        <SystemStatus icon={Battery} label="Bateria" value="OK" color="#22c55e" />
        <SystemStatus icon={Thermometer} label="Temp." value="OK" color="#22d3ee" />
        <SystemStatus icon={Leaf} label="Emissões" value={powertrain.type === "BEV" ? "0" : "OK"} color="#22c55e" />
      </div>

      <div className="flex items-center justify-between px-1">
        <p className="text-[18px] font-black tracking-[0.12em]"><span style={{ color: "#22c55e" }}>⌁</span> PARÂMETROS OBD2</p>
        <span className="text-[10px] font-black" style={{ color: "#22c55e" }}>{liveCount} AO VIVO</span>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {Object.entries(categories).map(([cat, list]) => (
          <div key={cat} className="obd-neon-panel rounded-[24px] p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[12px] uppercase tracking-[0.14em] font-black" style={{ color: cat.includes("Temperatura") || cat.includes("Bateria") ? "#22d3ee" : "#22c55e" }}>{cat}</p>
              <span className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>›</span>
            </div>
            <div className="space-y-2">
              {list.slice(0, 4).map((item) => (
                <div key={`${cat}-${item.pid}`} className="rounded-2xl p-3 flex items-center justify-between" style={{ background: "rgba(255,255,255,.035)", border: "1px solid var(--obd-border)" }}>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.08em]" style={{ color: "var(--obd-fg-muted)" }}>{item.label}</p>
                    <p className="text-2xl font-black tabular-nums" style={{ color: "var(--obd-fg)" }}>{item.value.toFixed(item.value % 1 ? 1 : 0)} <span className="text-[11px] font-bold" style={{ color: item.color }}>{item.unit}</span></p>
                  </div>
                  <div className="w-28 h-8 flex items-center justify-end text-[9px] uppercase tracking-wider" style={{ color: "var(--obd-fg-muted)" }}>
                    ao vivo
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <MicroCard
          icon={Zap}
          color="#22c55e"
          label="Consumo médio"
          value={avgConsumption ? avgConsumption.toFixed(1) : "—"}
          unit={powertrain.hasFuel ? "km/L" : "kWh/100km"}
          data={trips.filter(t => t.c > 0).map(t => t.c).reverse()}
        />
        <MicroCard
          icon={Gauge}
          color="#22d3ee"
          label={`Vel. média · máx ${maxSpeedObserved ? Math.round(maxSpeedObserved) : "—"}`}
          value={avgSpeed ? Math.round(avgSpeed) : "—"}
          unit="km/h"
          data={speedTrips.map(t => t.avg).reverse()}
        />
      </div>

      <VehicleIdentificationCard compact />
      <DtcCenterCard vehicleId={vehicleId} />


      <DiagnosticAiCard vehicleId={vehicleId} />
      <DiagnosticChatPanel vehicleId={vehicleId} />
      <SessionComparisonCard vehicleId={vehicleId ?? null} />
      <PredictiveMaintenanceCard vehicleId={vehicleId ?? null} />
      <BaselineAlertsCard vehicleId={vehicleId ?? null} />
      <RawLogCard />
    </div>
  );
}

function MicroCard({ icon: Icon, color, label, value, unit, data }: {
  icon: typeof Zap; color: string; label: string; value: string | number; unit: string; data: number[];
}) {
  const chart = data.map((v, i) => ({ i, v }));
  return (
    <div className="rounded-3xl p-3.5" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)", boxShadow: "0 18px 44px -30px rgba(34,197,94,.45)" }}>
      <div className="flex items-center justify-between mb-2">
        <Icon className="w-4 h-4" style={{ color, filter: `drop-shadow(0 0 8px ${color}80)` }} />
        <span className="text-[9px] uppercase tracking-[0.18em] font-black" style={{ color: "var(--obd-fg-muted)" }}>{label}</span>
      </div>
      <div className="flex items-baseline gap-1 mb-1">
        <span className="text-2xl font-black tabular-nums" style={{ color: "var(--obd-fg)" }}>{value}</span>
        <span className="text-[10px] font-bold" style={{ color }}>{unit}</span>
      </div>
      <div className="h-8 -mx-1">
        {chart.length >= 2 ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chart}>
              <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.8} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-[9px] uppercase tracking-wider" style={{ color: "var(--obd-fg-muted)" }}>
            sem histórico
          </div>
        )}
      </div>
    </div>
  );
}


function SystemStatus({ icon: Icon, label, value, color }: { icon: typeof Zap; label: string; value: string; color: string }) {
  return (
    <div className="rounded-2xl p-3" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
      <Icon className="w-5 h-5 mb-2" style={{ color, filter: `drop-shadow(0 0 8px ${color}80)` }} />
      <p className="text-[9px] uppercase tracking-[0.14em] font-bold" style={{ color: "var(--obd-fg-muted)" }}>{label}</p>
      <p className="text-sm font-black" style={{ color }}>{value}</p>
    </div>
  );
}

function PowertrainIllustration({ powertrain, electric, combustion }: { powertrain: PowertrainInfo; electric: number; combustion: number }) {
  // Ilustração SVG correspondente ao tipo real do veículo detectado em
  // detectPowertrain(). Mantém a mesma linguagem visual (traços finos,
  // emerald/cyan, animação dashed) — só muda o conteúdo desenhado.
  const stroke = "#22c55e";
  const accent = "#22d3ee";

  if (powertrain.type === "BEV") {
    // 100% elétrico: pack de bateria + motor elétrico, sem escape/combustão.
    return (
      <div className="relative h-40 mt-3 opacity-95">
        <svg viewBox="0 0 320 170" className="w-full h-full">
          {/* silhueta do veículo */}
          <path d="M 22 108 Q 30 82 62 74 L 92 60 Q 138 44 190 52 Q 232 58 270 78 Q 298 92 300 112 L 288 126 L 38 126 Z" fill="rgba(34,211,238,.04)" stroke={accent} strokeWidth="1.2" opacity=".9" />
          <circle cx="80" cy="128" r="16" fill="none" stroke={accent} strokeWidth="1.5" />
          <circle cx="246" cy="128" r="16" fill="none" stroke={accent} strokeWidth="1.5" />
          {/* pack de bateria HV no assoalho */}
          <rect x="92" y="100" width="140" height="14" rx="3" fill={accent} opacity=".25" stroke={accent} strokeWidth="1.2" />
          <g stroke={accent} strokeWidth="0.8" opacity=".7">
            {Array.from({ length: 7 }).map((_, i) => (
              <line key={i} x1={108 + i * 18} y1="100" x2={108 + i * 18} y2="114" />
            ))}
          </g>
          {/* motor elétrico dianteiro */}
          <circle cx="252" cy="92" r="14" fill="none" stroke={accent} strokeWidth="1.5" />
          <text x="252" y="96" textAnchor="middle" fontSize="10" fontWeight="900" fill={accent}>M</text>
          {/* fluxo de energia bateria → motor */}
          <motion.path d="M 220 100 C 235 96, 245 94, 252 92" stroke={accent} strokeWidth="2" fill="none" strokeDasharray="5 5" animate={{ strokeDashoffset: [0, -20] }} transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }} />
          <text x="160" y="154" textAnchor="middle" fontSize="10" fontWeight="900" fill={accent}>100% ELÉTRICO · BEV</text>
        </svg>
      </div>
    );
  }

  if (powertrain.type === "PHEV" || powertrain.type === "HEV") {
    // Híbrido: motor a combustão + bateria + motor elétrico, com fluxos.
    // PHEV adiciona um plug indicando recarga externa.
    const isPlugIn = powertrain.type === "PHEV";
    return (
      <div className="relative h-40 mt-3 opacity-95">
        <svg viewBox="0 0 320 170" className="w-full h-full">
          <path d="M 22 108 Q 30 82 62 74 L 92 60 Q 138 44 190 52 Q 232 58 270 78 Q 298 92 300 112 L 288 126 L 38 126 Z" fill="rgba(34,197,94,.035)" stroke={stroke} strokeWidth="1.2" opacity=".85" />
          <circle cx="80" cy="128" r="16" fill="none" stroke={accent} strokeWidth="1.5" />
          <circle cx="246" cy="128" r="16" fill="none" stroke={accent} strokeWidth="1.5" />
          {/* bateria intermediária */}
          <rect x="146" y="92" width="60" height="16" rx="3" fill={stroke} opacity=".55" stroke={stroke} strokeWidth="1" />
          {/* motor ICE */}
          <circle cx="96" cy="92" r="18" fill="rgba(34,197,94,.18)" stroke={stroke} strokeWidth="1.5" />
          <text x="96" y="96" textAnchor="middle" fontSize="9" fontWeight="900" fill={stroke}>ICE</text>
          {/* motor elétrico */}
          <circle cx="248" cy="92" r="14" fill="none" stroke={accent} strokeWidth="1.5" />
          <text x="248" y="96" textAnchor="middle" fontSize="9" fontWeight="900" fill={accent}>EV</text>
          <motion.path d="M 116 94 C 130 90, 140 92, 146 98" stroke={stroke} strokeWidth="2" fill="none" strokeDasharray="5 5" animate={{ strokeDashoffset: [0, -20] }} transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }} />
          <motion.path d="M 234 92 C 222 92, 214 94, 206 98" stroke={accent} strokeWidth="2" fill="none" strokeDasharray="5 5" animate={{ strokeDashoffset: [0, -20] }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }} />
          {isPlugIn && (
            <>
              {/* plug de recarga externa */}
              <line x1="176" y1="78" x2="176" y2="62" stroke={accent} strokeWidth="1.4" />
              <rect x="170" y="50" width="12" height="14" rx="2" fill="none" stroke={accent} strokeWidth="1.4" />
              <line x1="173" y1="50" x2="173" y2="46" stroke={accent} strokeWidth="1.4" />
              <line x1="179" y1="50" x2="179" y2="46" stroke={accent} strokeWidth="1.4" />
            </>
          )}
          <text x="96" y="154" textAnchor="middle" fontSize="10" fill={stroke} fontWeight="900">{combustion}% ICE</text>
          <text x="248" y="154" textAnchor="middle" fontSize="10" fill={accent} fontWeight="900">{electric}% EV</text>
          <text x="172" y="40" textAnchor="middle" fontSize="9" fill={accent} fontWeight="900">{isPlugIn ? "PLUG-IN · PHEV" : "HÍBRIDO · HEV"}</text>
        </svg>
      </div>
    );
  }

  // ICE — somente motor a combustão + escape, sem bateria HV nem fluxo elétrico.
  return (
    <div className="relative h-40 mt-3 opacity-95">
      <svg viewBox="0 0 320 170" className="w-full h-full">
        <path d="M 22 108 Q 30 82 62 74 L 92 60 Q 138 44 190 52 Q 232 58 270 78 Q 298 92 300 112 L 288 126 L 38 126 Z" fill="rgba(34,197,94,.035)" stroke={stroke} strokeWidth="1.2" opacity=".85" />
        <circle cx="80" cy="128" r="16" fill="none" stroke={stroke} strokeWidth="1.5" />
        <circle cx="246" cy="128" r="16" fill="none" stroke={stroke} strokeWidth="1.5" />
        {/* bloco do motor */}
        <rect x="74" y="78" width="68" height="38" rx="4" fill="rgba(34,197,94,.18)" stroke={stroke} strokeWidth="1.4" />
        {/* 4 cilindros */}
        <g stroke={stroke} strokeWidth="1.1" opacity=".85">
          {Array.from({ length: 4 }).map((_, i) => (
            <circle key={i} cx={86 + i * 14} cy={97} r={5} fill="rgba(34,197,94,.25)" />
          ))}
        </g>
        <text x="108" y="74" textAnchor="middle" fontSize="9" fontWeight="900" fill={stroke}>MOTOR</text>
        {/* escapamento */}
        <path d="M 142 108 L 240 108 L 252 112 L 280 112" stroke={stroke} strokeWidth="1.6" fill="none" />
        {/* fumaça animada do escape */}
        <motion.circle cx="288" cy="108" r="3" fill={stroke} opacity=".5" animate={{ cx: [288, 304], opacity: [.5, 0] }} transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }} />
        <motion.circle cx="288" cy="108" r="4" fill={stroke} opacity=".4" animate={{ cx: [288, 308], opacity: [.4, 0] }} transition={{ duration: 1.4, repeat: Infinity, ease: "linear", delay: 0.5 }} />
        <text x="160" y="154" textAnchor="middle" fontSize="10" fontWeight="900" fill={stroke}>COMBUSTÃO · ICE</text>
      </svg>
    </div>
  );
}


// =====================================================================
// TAB 3 — LIVE DATA / BMS (mesmo padrão visual do mockup)
// =====================================================================
function BmsTab({ vehicleId, battery, row }: { vehicleId: number; battery: BatteryHealth | null; row: import("@/hooks/use-garage").UserVehicleWithDetails | undefined }) {
  const { lastLiveAt } = useLivePidValues(vehicleId);
  const powertrain: PowertrainInfo = useMemo(() => detectPowertrain({
    modelText: row?.vehicle.modelText,
    brandText: row?.vehicle.brandText,
    versionName: row?.version?.name,
    batteryKwh: row?.version?.batteryKwh,
    motorKw: row?.version?.motorKw,
    rangeKm: row?.version?.rangeKm,
  }), [row]);
  const hasHv = powertrain.hasBattery;
  const brandText = row?.vehicle.brandText ?? row?.brand?.name ?? null;

  return (
    <div className="space-y-4 obd-unified">
      <ObdConnectCard vehicleId={vehicleId} />

      {/* Identificação clara de qual bateria está sendo medida */}
      <div className="obd-neon-panel rounded-[28px] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(34,197,94,.12)", border: "1px solid #22c55e60" }}>
              <Battery className="w-6 h-6" style={{ color: "#22c55e" }} />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] font-black obd-neon-text">
                {hasHv ? "Bateria de Tração (HV) + 12V" : "Bateria 12V (Auxiliar)"}
              </p>
              <p className="text-[12px]" style={{ color: "var(--obd-fg-muted)" }}>
                {hasHv
                  ? `Pack de alta voltagem${row?.version?.batteryKwh ? ` · ${row.version.batteryKwh} kWh` : ""} · leituras reais via BMS (Mode 22) + 12V auxiliar (PID 0142)`
                  : "Bateria de partida e eletrônica · leitura real do PID 0142"}
              </p>
              <p className="text-[10px] mt-1" style={{ color: "var(--obd-fg-muted)" }}>
                {lastLiveAt ? `ELM327 · última amostra ${Math.max(0, Math.round((Date.now() - lastLiveAt) / 1000))}s atrás` : "Aguardando dados do ELM327"}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-xl text-sm font-black" style={{ background: "rgba(34,197,94,.15)", color: "#22c55e", border: "1px solid #22c55e60" }}>{lastLiveAt ? "LIVE" : "OFFLINE"}</span>
        </div>
      </div>

      {/* Painel real de saúde — somente dados que efetivamente respondem */}
      <BatteryHealthPanel vehicleId={vehicleId} brandText={brandText} powertrain={powertrain} />

      {/* SoH inteligente — só para HV, e ele próprio decide se mostra valor real ou nada */}
      {hasHv ? (
        <SohDetectionCard
          vehicleId={vehicleId}
          brandText={brandText}
          modelText={row?.vehicle.modelText ?? row?.model?.name ?? null}
          avgVoltage={battery?.avgVoltage ?? null}
          fallbackSohPercent={battery?.healthPercent ?? null}
          onSohChange={() => { /* exibido dentro do próprio card */ }}
        />
      ) : null}
    </div>
  );
}

function BmsSummary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl p-2 text-center" style={{ background: "rgba(255,255,255,.035)", border: "1px solid var(--obd-border)" }}>
      <p className="text-[9px] uppercase font-black" style={{ color: "var(--obd-fg-muted)" }}>{label}</p>
      <p className="text-[13px] font-black tabular-nums" style={{ color: "#22d3ee" }}>{value}</p>
    </div>
  );
}


// =====================================================================
// TAB 4 — HISTÓRICO (mesmo padrão visual do mockup)
// =====================================================================
function HistoryTab({ vehicleId }: { vehicleId: number }) {
  const [trips, setTrips] = useState<Array<{ started_at: string; distance_km: number | null; avg_consumption: number | null; max_speed: number | null }>>([]);
  type ObdSessionLite = { id: number; started_at: string; ended_at: string | null; vin: string | null; protocol: string | null; dtcs: unknown; summary: unknown };
  const [sessions, setSessions] = useState<ObdSessionLite[]>([]);
  const [openSession, setOpenSession] = useState<ObdSessionLite | null>(null);

  useEffect(() => {
    supabase.from("obd_trips")
      .select("started_at, distance_km, avg_consumption, max_speed")
      .eq("user_vehicle_id", vehicleId)
      .order("started_at", { ascending: false })
      .limit(12)
      .then(({ data }) => setTrips((data ?? []) as typeof trips));
    supabase.from("obd_sessions")
      .select("id, started_at, ended_at, vin, protocol, dtcs, summary")
      .eq("user_vehicle_id", vehicleId)
      .order("started_at", { ascending: false })
      .limit(20)
      .then(({ data }) => setSessions((data ?? []) as ObdSessionLite[]));
  }, [vehicleId]);

  // Sem viagens reais gravadas → gráfico vazio (regra "nada inventado").
  const chart = trips.slice().reverse();
  const totalKm = chart.reduce((sum, trip) => sum + (trip.distance_km ?? 0), 0);
  const maxSpeed = Math.max(...chart.map((trip) => trip.max_speed ?? 0), 0);

  return (
    <div className="space-y-4 obd-unified">
      <div className="obd-neon-panel rounded-[28px] p-5">
        <p className="text-[11px] uppercase tracking-[0.24em] font-black obd-neon-text">Histórico</p>
        <h2 className="text-3xl font-black tracking-wide mt-1">RELATÓRIOS OBD</h2>
        <p className="text-[12px] mt-2" style={{ color: "var(--obd-fg-muted)" }}>Viagens, consumo e sessões gravadas. Toque em uma sessão para ver gráficos evolutivos, comparar e exportar PDF.</p>
        <div className="grid grid-cols-3 gap-2 mt-4">
          <BmsSummary label="Km total" value={`${Math.round(totalKm)} km`} />
          <BmsSummary label="Pico vel." value={`${Math.round(maxSpeed)} km/h`} />
          <BmsSummary label="Sessões" value={`${sessions.length}`} />
        </div>
      </div>

      <div className="obd-neon-panel rounded-[28px] p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[14px] uppercase tracking-[0.14em] font-black" style={{ color: "#22c55e" }}>Distância por viagem</p>
          <span className="text-[10px] font-black" style={{ color: "var(--obd-fg-muted)" }}>AO VIVO</span>
        </div>
        <div className="h-44">
          {chart.length >= 2 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chart}>
                <Line type="monotone" dataKey="distance_km" stroke="#22c55e" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="max_speed" stroke="#22d3ee" strokeWidth={1.5} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>
              Sem viagens registradas — dirija com o dongle conectado para gerar histórico real.
            </div>
          )}
        </div>
      </div>

      {/* Sessões OBD2 (clicáveis para detalhes + PDF + comparação) */}
      {sessions.length > 0 && (
        <div>
          <div className="flex items-center justify-between px-1 mb-2">
            <p className="text-[14px] font-black tracking-wide" style={{ color: "#22c55e" }}>SESSÕES OBD2</p>
            <span className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>Toque para abrir</span>
          </div>
          <div className="space-y-2">
            {sessions.map((s) => {
              const dtcs = Array.isArray(s.dtcs) ? (s.dtcs as string[]) : [];
              const summary = (s.summary as Record<string, { value?: number; avg?: number }>) ?? {};
              const pidCount = Object.keys(summary).length;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setOpenSession(s)}
                  className="w-full obd-neon-panel rounded-2xl p-3 flex items-center gap-3 active:scale-[.99] transition text-left"
                >
                  <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ background: dtcs.length ? "rgba(239,68,68,.12)" : "rgba(34,197,94,.12)", color: dtcs.length ? "#ef4444" : "#22c55e", border: `1px solid ${dtcs.length ? "#ef444455" : "#22c55e55"}` }}>
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black truncate">Sessão #{s.id}</p>
                    <p className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>{new Date(s.started_at).toLocaleString("pt-BR")}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-black" style={{ color: dtcs.length ? "#ef4444" : "#22c55e" }}>
                      {dtcs.length ? `${dtcs.length} DTC` : "Sem DTC"}
                    </p>
                    <p className="text-[10px]" style={{ color: "#22d3ee" }}>{pidCount} PIDs</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Viagens (lista existente) */}
      <div className="space-y-2">
        {chart.slice().reverse().map((trip, i) => (
          <div key={`${trip.started_at}-${i}`} className="obd-neon-panel rounded-2xl p-3 flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ background: "rgba(34,197,94,.12)", color: "#22c55e", border: "1px solid #22c55e55" }}>
              <CalendarDays className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-black">Viagem #{chart.length - i}</p>
              <p className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>{new Date(trip.started_at).toLocaleString("pt-BR")}</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-black" style={{ color: "#22c55e" }}>{Math.round(trip.distance_km ?? 0)} km</p>
              <p className="text-[10px]" style={{ color: "#22d3ee" }}>{Math.round(trip.max_speed ?? 0)} km/h</p>
            </div>
          </div>
        ))}
      </div>

      {/* Telemetria histórica e diário de bordo — movidos da aba Diagnóstico */}
      <TelemetryHistoryCard vehicleId={vehicleId ?? null} />
      <ObdTimelineCard vehicleId={vehicleId ?? null} />



      {openSession && (
        <SessionDetailModal
          vehicleId={vehicleId}
          session={openSession}
          allSessions={sessions}
          onClose={() => setOpenSession(null)}
        />
      )}
    </div>
  );
}


// =====================================================================
// TAB 5 — OFICINA / MANUTENÇÃO (mesmo padrão visual do mockup)
// =====================================================================
function WorkshopTab({ vehicleId }: { vehicleId: number; onSeed?: () => void; onClear?: () => void; demoBusy?: "seed" | "clear" | null }) {
  const [lastSummary, setLastSummary] = useState<Record<string, { value?: number; unit?: string }>>({});

  useEffect(() => {
    supabase.from("obd_sessions").select("summary")
      .eq("user_vehicle_id", vehicleId)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setLastSummary((data?.summary as Record<string, { value?: number; unit?: string }>) ?? {}));
  }, [vehicleId]);

  const v12 = lastSummary["0142"]?.value;
  const tCoolant = lastSummary["0105"]?.value;
  const tasks = [
    { title: "Scanner completo", desc: "Códigos DTC, freeze frame e sensores críticos", status: "Pronto", color: "#22c55e", icon: Activity },
    { title: "Bateria e alternador", desc: typeof v12 === "number" ? `Tensão atual ${v12.toFixed(1)} V` : "Aguardando leitura da ECU", status: typeof v12 === "number" ? (v12 < 12.2 ? "Baixa" : "OK") : "—", color: "#22d3ee", icon: Battery },
    { title: "Temperatura do sistema", desc: typeof tCoolant === "number" ? `Motor ${Math.round(tCoolant)}°C` : "Aguardando leitura da ECU", status: typeof tCoolant === "number" ? (tCoolant > 105 ? "Monitorar" : "OK") : "—", color: "#f59e0b", icon: Thermometer },
  ];

  return (
    <div className="space-y-4 obd-unified">
      {/* CONFIG OBD2 — atalho para conectar dongle */}
      <ObdConnectCard vehicleId={vehicleId} />

      {/* Adaptador: pergunta única + link de compra (produto físico, navegador externo) */}
      <ObdAdapterPrompt source="scanner" />

      {/* Instruções passo-a-passo de como conectar o dongle */}
      <ConnectionInstructions />


      {/* Compartilhamento AO VIVO — link para oficina/prestador ver PIDs em tempo real */}
      <ObdLiveSharePanel vehicleId={vehicleId} />

      <div className="obd-neon-panel rounded-[28px] p-5">
        <p className="text-[11px] uppercase tracking-[0.24em] font-black obd-neon-text">Oficina IA</p>
        <h2 className="text-3xl font-black tracking-wide mt-1">MANUTENÇÃO</h2>
        <p className="text-[12px] mt-2" style={{ color: "var(--obd-fg-muted)" }}>Painel preventivo com itens que podem ser exibidos ou removidos pelo usuário no painel principal.</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <BmsSummary label="Falhas" value="—" />
        <BmsSummary label="Saúde" value="—" />
        <BmsSummary label="Prioridade" value="—" />
      </div>


      <div className="space-y-3">
        {tasks.map((task) => {
          const Icon = task.icon;
          return (
            <div key={task.title} className="obd-neon-panel rounded-[24px] p-4 flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: `${task.color}18`, color: task.color, border: `1px solid ${task.color}55` }}>
                <Icon className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-base font-black truncate">{task.title}</p>
                <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>{task.desc}</p>
              </div>
              <span className="px-3 py-1 rounded-xl text-[10px] font-black" style={{ color: task.color, border: `1px solid ${task.color}60`, background: `${task.color}12` }}>{task.status}</span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="w-full rounded-[28px] p-4 text-left active:scale-[.99] transition"
        style={{ background: "rgba(34,197,94,.1)", border: "1px solid #22c55e80", color: "#22c55e", boxShadow: "0 0 24px -10px rgba(34,197,94,.75)" }}
        onClick={() => toast.info("Use Customizar na tela inicial para escolher os mostradores exibidos.")}
      >
        <span className="block text-sm font-black">Customizar mostradores</span>
        <span className="block text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>Escolha quais dados da manutenção aparecem na tela inicial e no painel.</span>
      </button>
    </div>
  );
}
