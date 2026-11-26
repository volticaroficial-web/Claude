// Gerenciador de alertas configuráveis pelo usuário.
// Shell VoltiCar OBD2 compartilhado (dark/light).
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Plus, Trash2, Bell, BellOff, AlertCircle, Loader2, LayoutDashboard, Eye, Edit3, Volume2, Play } from "lucide-react";
import { useUserVehicles } from "@/hooks/use-garage";
import { detectPowertrain } from "@/lib/obd-powertrain";
import { METRICS_CATALOG, getMetric } from "@/lib/obd-metrics-catalog";
import {
  subscribeObdLive,
  getObdLiveSnapshot,
  resolveReadingState,
  type ObdLiveSnapshot,
} from "@/lib/obd/live-session";
import {
  listObdAlerts, upsertObdAlert, deleteObdAlert, listAlertEvents,
  type ObdAlertRule,
} from "@/lib/obd-customization.functions";
import { playAlertSound, ALERT_SOUND_OPTIONS, type AlertSound } from "@/lib/audio-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { ObdThemeProvider } from "@/components/obd-pro/obd-theme-provider";
import { ObdModeToggle } from "@/components/obd-pro/mode-toggle";
import { ObdAlertsPermissionGate } from "@/components/obd-alerts-permission-gate";
import { toast } from "sonner";


const OPERATORS = [
  { v: "gt", label: "maior que (>)" },
  { v: "gte", label: "maior ou igual (≥)" },
  { v: "lt", label: "menor que (<)" },
  { v: "lte", label: "menor ou igual (≤)" },
  { v: "eq", label: "igual a (=)" },
] as const;

// Deriva o valor atual de uma métrica a partir do snapshot ao vivo do engine
// OBD. PID direto quando `source==="pid"`; para métricas `derived` do tipo
// `live` usa a fórmula `computeLive` do catálogo (dados 100% reais). Sem
// leitura correspondente → null (a UI mostra "—", nunca 0 fabricado).
function readLiveMetric(metricKey: string, snap: ObdLiveSnapshot | null): number | null {
  const m = getMetric(metricKey);
  if (!m || !snap) return null;
  if (m.source === "pid" && m.pid) {
    const reading = snap.pids[m.pid.toUpperCase()];
    if (!reading) return null;
    if (resolveReadingState(reading) !== "ok") return null;
    return typeof reading.value === "number" && Number.isFinite(reading.value) ? reading.value : null;
  }
  if (m.source === "derived" && m.derivedFrom === "live" && typeof m.computeLive === "function") {
    const pidMap: Record<string, number> = {};
    for (const [pid, r] of Object.entries(snap.pids)) {
      if (resolveReadingState(r) === "ok" && typeof r.value === "number" && Number.isFinite(r.value)) {
        pidMap[pid.toUpperCase()] = r.value;
      }
    }
    const v = m.computeLive(pidMap);
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  }
  return null;
}

export default function ObdAlertasPage() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd_/alertas" });
  const vehicleId = Number(params.id);
  return (
    <ObdThemeProvider vehicleId={vehicleId}>
      <ObdAlertasInner />
    </ObdThemeProvider>
  );
}

function ObdAlertasInner() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd_/alertas" });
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
  });

  const [alerts, setAlerts] = useState<ObdAlertRule[]>([]);
  const [events, setEvents] = useState<Array<{ id: string; metric: string; value: number; threshold: number; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<ObdAlertRule> | null>(null);
  const [inspecting, setInspecting] = useState<ObdAlertRule | null>(null);
  const [inspectEvents, setInspectEvents] = useState<typeof events>([]);
  // Snapshot ao vivo do engine OBD — atualizado a cada resposta do ELM327.
  // Usado tanto na listagem quanto no diálogo de inspeção para mostrar o
  // valor real do PID em tempo real (sem consultar o banco).
  const [liveSnap, setLiveSnap] = useState<ObdLiveSnapshot | null>(getObdLiveSnapshot());
  useEffect(() => {
    setLiveSnap(getObdLiveSnapshot());
    const unsub = subscribeObdLive(({ snapshot }) => setLiveSnap(snapshot));
    return () => { unsub(); };
  }, []);

  const openInspect = (rule: ObdAlertRule) => {
    setInspecting(rule);
    setInspectEvents(events.filter((e) => e.metric === rule.metric).slice(0, 20));
  };
  const inspectValue = inspecting ? readLiveMetric(inspecting.metric, liveSnap) : null;

  const reload = async () => {
    setLoading(true);
    try {
      const [a, e] = await Promise.all([
        listObdAlerts({ data: { vehicleId } }),
        listAlertEvents({ data: { vehicleId, limit: 20 } }),
      ]);
      setAlerts(a);
      setEvents(e as typeof events);
    } finally { setLoading(false); }
  };

  useEffect(() => { if (vehicleId) reload(); }, [vehicleId]);

  const newAlert = () => {
    const def = METRICS_CATALOG.find((m) => !m.powertrains || m.powertrains.includes(powertrain.type))!;
    setEditing({
      metric: def.key,
      label: `Alerta: ${def.label}`,
      operator: "lt",
      threshold: def.healthyMin ?? 20,
      unit: def.unit,
      enabled: true,
      notify_push: true,
      audible: false,
      sound_type: "beep",
      cooldown_minutes: 30,
    });
  };

  const save = async () => {
    if (!editing) return;
    try {
      await upsertObdAlert({
        data: {
          id: editing.id,
          vehicleId,
          metric: editing.metric!,
          label: editing.label || "Alerta",
          operator: editing.operator as "gt" | "lt" | "gte" | "lte" | "eq",
          threshold: Number(editing.threshold),
          unit: editing.unit ?? null,
          enabled: editing.enabled ?? true,
          notify_push: editing.notify_push ?? true,
          audible: editing.audible ?? false,
          sound_type: (editing.sound_type as AlertSound) ?? "beep",
          cooldown_minutes: editing.cooldown_minutes ?? 30,
        },
      });
      toast.success("Alerta salvo.");
      setEditing(null);
      reload();
    } catch (e) {
      toast.error("Falha: " + (e instanceof Error ? e.message : "erro"));
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Remover este alerta?")) return;
    await deleteObdAlert({ data: { id } });
    toast.success("Removido.");
    reload();
  };

  const toggle = async (rule: ObdAlertRule) => {
    await upsertObdAlert({
      data: {
        id: rule.id, vehicleId,
        metric: rule.metric, label: rule.label,
        operator: rule.operator, threshold: Number(rule.threshold),
        unit: rule.unit, enabled: !rule.enabled,
        notify_push: rule.notify_push,
        audible: rule.audible ?? false,
        sound_type: (rule.sound_type as AlertSound) ?? "beep",
        cooldown_minutes: rule.cooldown_minutes,
      },
    });
    reload();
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
              ALERTAS · {row ? `${row.vehicle.brandText ?? ""} ${row.vehicle.modelText ?? ""}`.trim() : "Veículo"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate({ to: "/garagem/veiculo/$id/obd/painel", params: { id: String(vehicleId) } })}
              aria-label="Meu painel"
              className="w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition"
              style={{ background: "color-mix(in oklab, var(--obd-surface) 80%, transparent)", border: "1px solid var(--obd-border)", color: "var(--obd-fg)" }}
            >
              <LayoutDashboard className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={newAlert}
              className="w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition"
              style={{ background: "rgba(34,197,94,.12)", border: "1px solid #22c55e70", color: "#22c55e", boxShadow: "0 0 16px -6px rgba(34,197,94,.85)" }}
              aria-label="Novo alerta"
            >
              <Plus className="w-5 h-5" />
            </button>
            <ObdModeToggle className="hidden" />
          </div>
        </div>
      </header>


      <main className="px-4 py-4 space-y-6 pb-24 obd-unified">
        <ObdAlertsPermissionGate>
        {loading ? (
          <div className="py-12 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto text-zinc-400" /></div>
        ) : (
          <>
            {/* Regras */}
            <section>
              <h2 className="text-[10px] uppercase tracking-[0.2em] font-bold text-zinc-400 mb-2 px-1">Suas regras</h2>
              {alerts.length === 0 ? (
                <div className="obd-neon-panel rounded-[28px] p-6 text-center">
                  <Bell className="w-6 h-6 mx-auto text-zinc-300 mb-2" />
                  <p className="text-sm text-zinc-500 mb-3">Nenhum alerta configurado.</p>
                  <Button onClick={newAlert}>Criar primeiro alerta</Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {alerts.map((a) => {
                    const m = getMetric(a.metric);
                    const Icon = m?.icon ?? Bell;
                    const opLbl = OPERATORS.find((o) => o.v === a.operator)?.label ?? a.operator;
                    const live = readLiveMetric(a.metric, liveSnap);
                    const triggered = live != null && (() => {
                      const t = Number(a.threshold);
                      switch (a.operator) {
                        case "gt": return live > t;
                        case "gte": return live >= t;
                        case "lt": return live < t;
                        case "lte": return live <= t;
                        case "eq": return Math.abs(live - t) < 1e-6;
                        default: return false;
                      }
                    })();
                    return (
                      <div key={a.id} className="obd-neon-panel rounded-2xl p-3 flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                          style={{ background: (m?.color ?? "#64748b") + "15", color: m?.color ?? "#64748b" }}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate">{a.label}</p>
                          <p className="text-[11px] text-zinc-500">
                            {m?.label ?? a.metric} {opLbl} <span className="font-mono">{a.threshold}{a.unit ?? ""}</span>
                            {" · "}cooldown {a.cooldown_minutes}min
                          </p>
                          <p className="text-[11px] mt-0.5 font-mono tabular-nums" style={{ color: triggered ? "#ef4444" : (live != null ? "#22c55e" : "#71717a") }}>
                            Agora: {live != null ? `${live.toFixed(live % 1 ? 1 : 0)}${a.unit ?? ""}` : "— (sem leitura)"}
                          </p>
                        </div>
                        <Switch checked={a.enabled} onCheckedChange={() => toggle(a)} />
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => openInspect(a)} aria-label="Inspecionar">
                          <Eye className="w-4 h-4" style={{ color: "#22c55e" }} />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setEditing(a)} aria-label="Editar">
                          <Edit3 className="w-4 h-4 text-zinc-400" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => remove(a.id)} aria-label="Remover">
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Histórico */}
            <section>
              <h2 className="text-[10px] uppercase tracking-[0.2em] font-bold text-zinc-400 mb-2 px-1">Últimos disparos</h2>
              {events.length === 0 ? (
                <p className="text-[12px] text-zinc-400 px-1">Nenhum alerta foi disparado ainda.</p>
              ) : (
                <div className="space-y-1.5">
                  {events.map((e) => {
                    const m = getMetric(e.metric);
                    return (
                      <div key={e.id} className="obd-neon-panel rounded-xl p-3 flex items-center gap-2.5">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-amber-900 truncate">
                            {m?.label ?? e.metric} = <span className="font-mono">{e.value}</span> (limite {e.threshold})
                          </p>
                          <p className="text-[10px] text-amber-700/70">{new Date(e.created_at).toLocaleString("pt-BR")}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
        </ObdAlertsPermissionGate>
      </main>

      {/* Inspeção */}
      <Dialog open={inspecting != null} onOpenChange={(v) => { if (!v) setInspecting(null); }}>
        <DialogContent className="max-w-md" style={{ background: "#070a0d", color: "#f8fafc", border: "1px solid rgba(34,197,94,.28)" }}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="w-4 h-4" style={{ color: "#22c55e" }} />
              Inspeção do alerta
            </DialogTitle>
          </DialogHeader>
          {inspecting && (() => {
            const m = getMetric(inspecting.metric);
            const opLbl = OPERATORS.find((o) => o.v === inspecting.operator)?.label ?? inspecting.operator;
            const current = inspectValue;
            const threshold = Number(inspecting.threshold);
            // progress towards threshold
            let pct = 0;
            if (current != null && threshold > 0) {
              pct = inspecting.operator === "lt" || inspecting.operator === "lte"
                ? Math.min(100, Math.max(0, (1 - current / threshold) * 100))
                : Math.min(100, Math.max(0, (current / threshold) * 100));
            }
            const danger = pct >= 80;
            return (
              <div className="space-y-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] font-black" style={{ color: "#a1a1aa" }}>Métrica</p>
                  <p className="text-[16px] font-black">{m?.label ?? inspecting.metric}</p>
                </div>
                <div className="rounded-2xl p-3" style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.08)" }}>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.14em]" style={{ color: "#a1a1aa" }}>Valor atual</p>
                      <p className="text-3xl font-black tabular-nums">
                        {current != null ? current.toFixed(current % 1 ? 1 : 0) : "—"}
                        <span className="text-[11px] font-bold ml-1" style={{ color: m?.color ?? "#22c55e" }}>{inspecting.unit ?? ""}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-[0.14em]" style={{ color: "#a1a1aa" }}>Limite</p>
                      <p className="text-[14px] font-black font-mono">{opLbl.split(" ")[0]} {threshold}{inspecting.unit ?? ""}</p>
                    </div>
                  </div>
                  <div className="mt-3 h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,.08)" }}>
                    <div
                      className="h-full transition-all"
                      style={{ width: `${pct}%`, background: danger ? "#ef4444" : pct > 50 ? "#f59e0b" : "#22c55e" }}
                    />
                  </div>
                  <p className="text-[10px] mt-1" style={{ color: "#a1a1aa" }}>{pct.toFixed(0)}% até o limite</p>
                </div>

                <div>
                  <p className="text-[10px] uppercase tracking-[0.14em] font-black mb-1" style={{ color: "#a1a1aa" }}>Últimos disparos</p>
                  {inspectEvents.length === 0 ? (
                    <p className="text-[11px]" style={{ color: "#a1a1aa" }}>Sem disparos registrados.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-[180px] overflow-y-auto">
                      {inspectEvents.map((e) => (
                        <div key={e.id} className="rounded-lg px-2 py-1.5 flex items-center justify-between text-[11px]" style={{ background: "rgba(245,158,11,.08)", border: "1px solid #f59e0b40" }}>
                          <span className="font-mono">{e.value}{inspecting.unit ?? ""}</span>
                          <span style={{ color: "#a1a1aa" }}>{new Date(e.created_at).toLocaleString("pt-BR")}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
          <DialogFooter>
            <Button variant="outline" onClick={() => setInspecting(null)}>Fechar</Button>
            <Button onClick={() => { if (inspecting) { setEditing(inspecting); setInspecting(null); } }}>Ajustar limite</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Editor */}
      <Dialog open={editing != null} onOpenChange={(v) => { if (!v) setEditing(null); }}>
        <DialogContent className="max-w-md" style={{ background: "#070a0d", color: "#f8fafc", border: "1px solid rgba(34,197,94,.28)" }}>
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar alerta" : "Novo alerta"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-black" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>Métrica</label>
                <Select
                  value={editing.metric}
                  onValueChange={(v) => {
                    const m = getMetric(v);
                    setEditing({ ...editing, metric: v, unit: m?.unit, label: `Alerta: ${m?.label ?? v}` });
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Escolher métrica" /></SelectTrigger>
                  <SelectContent className="max-h-80 z-[80] bg-zinc-900 text-zinc-100 border-zinc-700">
                    {METRICS_CATALOG
                      .filter((m) => !m.powertrains || m.powertrains.includes(powertrain.type))
                      .map((m) => (
                        <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[11px] font-black" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>Título do alerta</label>
                <Input value={editing.label ?? ""} onChange={(e) => setEditing({ ...editing, label: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-black" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>Condição</label>
                  <Select value={editing.operator} onValueChange={(v) => setEditing({ ...editing, operator: v as ObdAlertRule["operator"] })}>
                    <SelectTrigger><SelectValue placeholder="Condição" /></SelectTrigger>
                    <SelectContent className="z-[80] bg-zinc-900 text-zinc-100 border-zinc-700">
                      {OPERATORS.map((o) => <SelectItem key={o.v} value={o.v}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-[11px] font-black" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>Valor ({editing.unit ?? ""})</label>
                  <Input
                    type="number" step="any"
                    value={editing.threshold ?? ""}
                    onChange={(e) => setEditing({ ...editing, threshold: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-black" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>Cooldown (min entre alertas)</label>
                <Input
                  type="number" min={1}
                  value={editing.cooldown_minutes ?? 30}
                  onChange={(e) => setEditing({ ...editing, cooldown_minutes: Number(e.target.value) })}
                />
              </div>
              <div className="flex items-center justify-between rounded-xl px-3 py-2" style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.08)" }}>
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-blue-600" />
                  <span className="text-sm">Enviar notificação push</span>
                </div>
                <Switch
                  checked={editing.notify_push ?? true}
                  onCheckedChange={(v) => setEditing({ ...editing, notify_push: v })}
                />
              </div>

              {/* Alerta sonoro */}
              <div className="rounded-xl px-3 py-2 space-y-2" style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.08)" }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-amber-500" />
                    <span className="text-sm">Tocar alerta sonoro</span>
                  </div>
                  <Switch
                    checked={editing.audible ?? false}
                    onCheckedChange={(v) => setEditing({ ...editing, audible: v })}
                  />
                </div>
                {editing.audible && (
                  <div className="flex items-center gap-2">
                    <Select
                      value={(editing.sound_type as AlertSound) ?? "beep"}
                      onValueChange={(v) => setEditing({ ...editing, sound_type: v as AlertSound })}
                    >
                      <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                      <SelectContent className="z-[80] bg-zinc-900 text-zinc-100 border-zinc-700">
                        {ALERT_SOUND_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button" size="sm" variant="outline"
                      onClick={() => playAlertSound((editing.sound_type as AlertSound) ?? "beep", editing.label || "Alerta de teste")}
                    >
                      <Play className="w-3.5 h-3.5 mr-1" /> Testar
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between rounded-xl px-3 py-2" style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.08)" }}>
                <div className="flex items-center gap-2">
                  {editing.enabled ? <Bell className="w-4 h-4 text-emerald-600" /> : <BellOff className="w-4 h-4 text-zinc-400" />}
                  <span className="text-sm">Alerta ativo</span>
                </div>
                <Switch
                  checked={editing.enabled ?? true}
                  onCheckedChange={(v) => setEditing({ ...editing, enabled: v })}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={save}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
