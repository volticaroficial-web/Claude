import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  clearObdDtcs,
  connectObd,
  disconnectObd,
  getObdConnection,
  isWebBluetoothSupported,
  isWebSerialSupported,
  POLL_PIDS,
  subscribeObdLive,
  subscribeObdStatus,
  SUPPORTED_PIDS,
  type Elm327Connection,
  type ObdLiveValue,
} from "@/lib/obd/live-session";
import { describeDtc } from "@/lib/obd/dtc-catalog";
import { ObdAnalytics } from "@/components/obd-analytics";
import {
  Activity, AlertTriangle, Bluetooth, BluetoothOff, CircleDot, FileText,
  Loader2, Play, RefreshCw, Square, Cable,
} from "lucide-react";
import { ObdNativeSppButton, isNativeSppSupported } from "@/components/obd-native-spp-button";
import { ObdNativeBleButton, isNativeBleSupported } from "@/components/obd-native-ble-button";



type ObdSessionRow = {
  id: number;
  user_vehicle_id: number;
  started_at: string;
  ended_at: string | null;
  vin: string | null;
  protocol: string | null;
  dtcs: unknown;
  summary: unknown;
  notes: string | null;
};

export function ObdPanel({ vehicleId }: { vehicleId: number }) {
  const [bleSupported] = useState(() => isWebBluetoothSupported());
  const [serialSupported] = useState(() => isWebSerialSupported());
  const [conn, setConn] = useState<Elm327Connection | null>(() => getObdConnection());

  const [connecting, setConnecting] = useState(false);
  const [initLog, setInitLog] = useState<string>("");
  const [vin, setVin] = useState<string | null>(null);
  const [dtcs, setDtcs] = useState<string[]>([]);
  const [live, setLive] = useState<Record<string, ObdLiveValue>>({});
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [sessions, setSessions] = useState<ObdSessionRow[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const sampleBuffer = useRef<{ ts: string; pid: string; value_num: number | null; value_text: string }[]>([]);
  const flushTimer = useRef<number | null>(null);
  const recordingRef = useRef(false);
  const sessionIdRef = useRef<number | null>(null);

  useEffect(() => { recordingRef.current = recording; }, [recording]);
  useEffect(() => { sessionIdRef.current = sessionId; }, [sessionId]);

  // Load history.
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoadingSessions(true);
      const { data, error } = await supabase
        .from("obd_sessions")
        .select("id, user_vehicle_id, started_at, ended_at, vin, protocol, dtcs, summary, notes")
        .eq("user_vehicle_id", vehicleId)
        .order("started_at", { ascending: false })
        .limit(20);
      if (!alive) return;
      if (error) toast.error("Falha ao carregar sessões: " + error.message);
      setSessions((data ?? []) as ObdSessionRow[]);
      setLoadingSessions(false);
    })();
    return () => { alive = false; };
  }, [vehicleId]);

  // A conexão OBD fica em sessão global para continuar ativa ao abrir os gráficos.
  useEffect(() => {
    const unsubscribeStatus = subscribeObdStatus((_state, activeConn) => {
      setConn(activeConn);
      if (!activeConn) setLive({});
    });
    const unsubscribeLive = subscribeObdLive(({ pid, reading }) => {
      setLive((prev) => ({ ...prev, [pid]: reading }));
      if (recordingRef.current && sessionIdRef.current) {
        sampleBuffer.current.push({
          ts: new Date().toISOString(),
          pid,
          value_num: reading.value,
          value_text: reading.raw ?? String(reading.value ?? ""),
        });
      }
    });
    return () => {
      if (flushTimer.current) window.clearInterval(flushTimer.current);
      unsubscribeStatus();
      unsubscribeLive();
    };
  }, []);

  // Listener global: outras telas podem solicitar "Apagar DTCs" (Mode 04)
  // através do evento `obd:clear-dtcs`. Responde via `obd:clear-dtcs:result`.
  useEffect(() => {
    const onClear = async (ev: Event) => {
      const detail = (ev as CustomEvent<{ requestId: string }>).detail;
      const requestId = detail?.requestId ?? "";
      const reply = (ok: boolean, message?: string) => {
        window.dispatchEvent(new CustomEvent("obd:clear-dtcs:result", { detail: { requestId, ok, message } }));
      };
      try {
        const fresh = await clearObdDtcs();
        setDtcs(fresh);
        reply(true);
      } catch (e) {
        reply(false, e instanceof Error ? e.message : "Falha ao enviar Mode 04.");
      }
    };
    window.addEventListener("obd:clear-dtcs", onClear);
    return () => window.removeEventListener("obd:clear-dtcs", onClear);
  }, [conn]);

  async function handleConnect(mode: "ble" | "serial") {
    if (mode === "ble" && !bleSupported) {
      toast.error("Bluetooth Web não disponível. Use Chrome (Android/Desktop).");
      return;
    }
    if (mode === "serial" && !serialSupported) {
      toast.error("Web Serial não disponível. Use Chrome/Edge no Desktop ou Chrome no Android (USB-OTG).");
      return;
    }
    setConnecting(true);
    try {
      toast.info("Inicializando ELM327…");
      const result = await connectObd({ mode, vehicleId });
      setInitLog(result.initLog);
      setConn(result.connection);
      setVin(result.vin);
      setDtcs(result.dtcs);
      toast.success(`Conectado: ${result.connection.deviceName}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setConnecting(false);

    }
  }

  async function handleDisconnect() {
    if (recording) await stopRecording();
    await disconnectObd();
    setConn(null);
    setLive({});
  }


  async function startRecording() {
    if (!conn) return;
    try {
      // Re-read VIN/DTCs at start of session.
      let v = vin;
      let d = dtcs;
      try { v = await conn.readVin(); setVin(v); } catch { /* keep */ }
      try { d = await conn.readDtcs(); setDtcs(d); } catch { /* keep */ }

      const { data, error } = await supabase
        .from("obd_sessions")
        .insert({
          user_vehicle_id: vehicleId,
          vin: v,
          dtcs: d,
          protocol: initLog.split("\n").pop() ?? null,
          summary: {},
        })
        .select("id")
        .single();
      if (error) throw error;
      setSessionId(data.id as number);
      sessionIdRef.current = data.id as number;
      setRecording(true);
      recordingRef.current = true;
      sampleBuffer.current = [];
      // Flush samples every 3s.
      flushTimer.current = window.setInterval(flushSamples, 3000);
      toast.success("Sessão iniciada — coletando dados.");
    } catch (e) {
      toast.error("Falha ao iniciar sessão: " + (e as Error).message);
    }
  }

  async function flushSamples() {
    const activeSessionId = sessionIdRef.current;
    if (!activeSessionId) return;
    const batch = sampleBuffer.current.splice(0, sampleBuffer.current.length);
    if (batch.length === 0) return;
    const rows = batch.map((s) => ({ session_id: activeSessionId, ...s }));
    const { error } = await supabase.from("obd_samples").insert(rows);
    if (error) console.warn("[obd] flush failed:", error.message);
  }

  async function stopRecording() {
    const activeSessionId = sessionIdRef.current;
    if (!activeSessionId) { setRecording(false); recordingRef.current = false; return; }
    setRecording(false);
    recordingRef.current = false;
    if (flushTimer.current) {
      window.clearInterval(flushTimer.current);
      flushTimer.current = null;
    }
    await flushSamples();

    // Compute summary from in-memory live snapshot + sampled values via a query.
    const { data: agg } = await supabase
      .from("obd_samples")
      .select("pid, value_num")
      .eq("session_id", activeSessionId);

    const summary: Record<string, { min: number; max: number; avg: number; count: number; unit: string; label: string }> = {};
    if (agg) {
      const groups: Record<string, number[]> = {};
      for (const s of agg as { pid: string; value_num: number | null }[]) {
        if (s.value_num === null || s.value_num === undefined) continue;
        (groups[s.pid] ||= []).push(Number(s.value_num));
      }
      for (const [pid, vals] of Object.entries(groups)) {
        if (vals.length === 0) continue;
        const meta = SUPPORTED_PIDS[pid];
        const min = Math.min(...vals);
        const max = Math.max(...vals);
        const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
        summary[pid] = {
          min: round(min), max: round(max), avg: round(avg), count: vals.length,
          unit: meta?.unit ?? "", label: meta?.label ?? pid,
        };
      }
    }

    const { error } = await supabase
      .from("obd_sessions")
      .update({ ended_at: new Date().toISOString(), summary, dtcs })
      .eq("id", activeSessionId);
    if (error) toast.error("Falha ao finalizar: " + error.message);
    else toast.success("Sessão salva e relatório gerado.");

    setSessionId(null);
    sessionIdRef.current = null;
    // Refresh list.
    const { data } = await supabase
      .from("obd_sessions")
      .select("id, user_vehicle_id, started_at, ended_at, vin, protocol, dtcs, summary, notes")
      .eq("user_vehicle_id", vehicleId)
      .order("started_at", { ascending: false })
      .limit(20);
    setSessions((data ?? []) as ObdSessionRow[]);
  }

  if (!bleSupported && !serialSupported && !isNativeSppSupported() && !isNativeBleSupported()) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-900">
        <div className="flex items-center gap-2 font-bold mb-2">
          <BluetoothOff className="w-4 h-4" /> Conexão OBD2 indisponível neste navegador
        </div>
        <p className="leading-relaxed">
          Use <strong>Chrome</strong> ou <strong>Edge</strong> em Desktop (Windows/Mac/Linux) ou Chrome em Android.
          Safari/iOS não suporta Web Bluetooth nem Web Serial.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header / Connect */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-slate-900 font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-600" /> Diagnóstico OBD2
              <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 text-[10px] ml-1">
                ADMIN · Beta
              </Badge>
            </h3>
            <p className="text-slate-500 text-xs mt-1">
              ELM327 via <strong>Bluetooth BLE</strong> (Vgate iCar Pro BLE, OBDLink CX) ou via <strong>Serial/COM</strong>{" "}
              (ELM327 v1.5 Classic pareado no Windows, ou cabo USB ELM327).
            </p>
          </div>
          {conn ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-semibold">
                <CircleDot className="w-3.5 h-3.5 animate-pulse" /> {conn.deviceName}
              </div>
              <Button size="sm" variant="outline" onClick={handleDisconnect}>
                <BluetoothOff className="w-3.5 h-3.5 mr-1" /> Desconectar
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <ObdNativeBleButton vehicleId={vehicleId} disabled={connecting} />
              <ObdNativeSppButton vehicleId={vehicleId} disabled={connecting} />
              {bleSupported && (
                <Button size="sm" onClick={() => handleConnect("ble")} disabled={connecting} className="bg-blue-600 hover:bg-blue-700 text-white">
                  {connecting ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Bluetooth className="w-3.5 h-3.5 mr-1" />}
                  {connecting ? "Conectando…" : "Bluetooth BLE"}
                </Button>
              )}
              {serialSupported && (
                <Button size="sm" variant="outline" onClick={() => handleConnect("serial")} disabled={connecting}>
                  {connecting ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Cable className="w-3.5 h-3.5 mr-1" />}
                  Serial / COM
                </Button>
              )}
            </div>
          )}
        </div>


        {conn && (
          <>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <InfoChip label="VIN" value={vin ?? "—"} mono />
              <InfoChip label="DTCs ativos" value={String(dtcs.length)} tone={dtcs.length ? "danger" : "ok"} />
              <InfoChip label="Protocolo" value={(initLog.split("\n").pop() ?? "—").slice(0, 18)} mono />
            </div>

            {dtcs.length > 0 && (
              <div className="mt-3 bg-red-50 border border-red-200 rounded-xl p-3">
                <p className="text-red-800 font-semibold text-xs mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Códigos de falha
                </p>
                <ul className="space-y-1.5">
                  {dtcs.map((c) => {
                    const info = describeDtc(c);
                    const toneCls =
                      info.severity === "high" ? "border-red-300 bg-white text-red-800"
                      : info.severity === "medium" ? "border-amber-300 bg-white text-amber-800"
                      : "border-slate-300 bg-white text-slate-700";
                    return (
                      <li key={c} className={`border ${toneCls} rounded-lg px-2.5 py-1.5 text-[11px]`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold">{info.code}</span>
                          <span className="text-[10px] opacity-70">{info.system}</span>
                        </div>
                        <p className="text-[11px] leading-snug mt-0.5">{info.description}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {POLL_PIDS.map((pid) => {
                const v = live[pid];
                const meta = SUPPORTED_PIDS[pid];
                return (
                  <div key={pid} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <p className="text-slate-500 text-[10px] uppercase tracking-wider">{meta?.label ?? pid}</p>
                    <p className="text-slate-900 font-bold text-lg leading-tight mt-0.5">
                      {v?.value !== null && v?.value !== undefined ? round(v.value) : "—"}
                      <span className="text-slate-400 text-xs font-normal ml-1">{meta?.unit}</span>
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center gap-2">
              {!recording ? (
                <Button size="sm" onClick={startRecording} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                  <Play className="w-3.5 h-3.5 mr-1" /> Iniciar sessão
                </Button>
              ) : (
                <Button size="sm" onClick={stopRecording} className="bg-rose-600 hover:bg-rose-700 text-white">
                  <Square className="w-3.5 h-3.5 mr-1" /> Parar e salvar
                </Button>
              )}
              {recording && <span className="text-xs text-slate-500">Gravando amostras…</span>}
            </div>
          </>
        )}
      </div>

      {/* Sessions / Reports */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <h4 className="text-slate-900 font-bold text-sm mb-3 flex items-center gap-2">
          <FileText className="w-4 h-4 text-slate-500" /> Relatórios anteriores
        </h4>
        {loadingSessions ? (
          <div className="text-slate-400 text-sm flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Carregando…</div>
        ) : sessions.length === 0 ? (
          <p className="text-slate-500 text-sm">Nenhuma sessão gravada ainda.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {sessions.map((s) => <SessionRow key={s.id} session={s} />)}
          </ul>
        )}
      </div>

      {/* Analytics + manutenção preditiva */}
      <ObdAnalytics vehicleId={vehicleId} />
    </div>

  );
}

function SessionRow({ session }: { session: ObdSessionRow }) {
  const [open, setOpen] = useState(false);
  const dtcs = Array.isArray(session.dtcs) ? (session.dtcs as string[]) : [];
  const summary = (session.summary ?? {}) as Record<string, { min: number; max: number; avg: number; count: number; unit: string; label: string }>;
  const durationMs = session.ended_at ? new Date(session.ended_at).getTime() - new Date(session.started_at).getTime() : null;
  return (
    <li className="py-3">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between text-left">
        <div>
          <p className="text-slate-900 font-semibold text-sm">
            {new Date(session.started_at).toLocaleString("pt-BR")}
          </p>
          <p className="text-slate-500 text-xs mt-0.5">
            {session.vin ? `VIN ${session.vin} · ` : ""}
            {dtcs.length} DTCs · {durationMs ? `${Math.round(durationMs / 1000)}s` : "em andamento"}
          </p>
        </div>
        <RefreshCw className={`w-4 h-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-3 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-2">
          {dtcs.length > 0 && (
            <div>
              <p className="font-semibold text-slate-700 mb-1">DTCs</p>
              <div className="flex flex-wrap gap-1">
                {dtcs.map((c) => <span key={c} className="bg-white border border-slate-200 px-1.5 py-0.5 rounded font-mono">{c}</span>)}
              </div>
            </div>
          )}
          <div>
            <p className="font-semibold text-slate-700 mb-1">PIDs (min / méd / máx)</p>
            {Object.keys(summary).length === 0 ? (
              <p className="text-slate-500">Sem amostras.</p>
            ) : (
              <table className="w-full text-left">
                <tbody>
                  {Object.entries(summary).map(([pid, v]) => (
                    <tr key={pid} className="border-t border-slate-200">
                      <td className="py-1 pr-2 text-slate-600">{v.label} <span className="text-slate-400 font-mono">({pid})</span></td>
                      <td className="py-1 text-slate-900 font-mono">{v.min} / {v.avg} / {v.max} {v.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function InfoChip({ label, value, mono, tone }: { label: string; value: string; mono?: boolean; tone?: "ok" | "danger" }) {
  const toneCls = tone === "danger" ? "border-red-200 bg-red-50 text-red-800"
    : tone === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : "border-slate-200 bg-slate-50 text-slate-700";
  return (
    <div className={`border rounded-xl px-3 py-2 ${toneCls}`}>
      <p className="text-[10px] uppercase tracking-wider opacity-70">{label}</p>
      <p className={`text-sm font-semibold ${mono ? "font-mono" : ""} truncate`}>{value}</p>
    </div>
  );
}

function round(n: number) {
  return Math.round(n * 10) / 10;
}

