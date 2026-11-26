import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { GarageNav } from "@/components/garage-nav";
import { useAuth } from "@/hooks/use-auth";
import {
  useGetAccelerationRanking,
  useCreateAccelerationTest,
  useListMyAccelerationTests,
} from "@workspace/api-client-react";
import {
  Gauge, Trophy, Zap, RotateCcw, CheckCircle2, AlertCircle,
  MapPin, Clock, Car,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useUserVehicles } from "@/hooks/use-garage";
import type { NativeLocationWatchId } from "@/lib/native/location";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

type Phase = "idle" | "requesting" | "waiting_stop" | "ready" | "running" | "done" | "error";

// Thresholds
const KMH_START = 6;          // km/h above which timer starts
const KMH_TARGET = 100;        // km/h at which timer stops
const MS_TO_KMH = 3.6;
const SMOOTH_WINDOW = 3;       // readings to average for display
const STABLE_STOP_COUNT = 4;   // consecutive readings below KMH_START to declare "ready"

function speedColor(kmh: number): string {
  if (kmh < 30) return "text-emerald-400";
  if (kmh < 60) return "text-yellow-400";
  if (kmh < 90) return "text-orange-400";
  return "text-red-400";
}

export default function AccelerationTest() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { data: vehicles } = useUserVehicles();
  const { data: ranking, refetch: refetchRanking } = useGetAccelerationRanking();
  const { data: myTests, refetch: refetchMy } = useListMyAccelerationTests({ query: { enabled: !!user } });
  const saveTest = useCreateAccelerationTest();

  const [tab, setTab] = useState<"test" | "ranking" | "my">("test");
  const [phase, setPhase] = useState<Phase>("idle");
  const [selectedVehicleIdx, setSelectedVehicleIdx] = useState(0);
  const [displaySpeed, setDisplaySpeed] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [finalTime, setFinalTime] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [saved, setSaved] = useState(false);

  // --- refs used inside watchPosition callback (avoids stale closure) ---
  const phaseRef = useRef<Phase>("idle");
  const watchIdRef = useRef<NativeLocationWatchId | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speedBufferRef = useRef<number[]>([]);   // rolling window for smoothing
  const stableStopCountRef = useRef(0);          // consecutive readings below KMH_START

  // Keep ref in sync with state
  const setPhaseSync = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  // Vehicle selection
  const allVehicles = vehicles ?? [];
  const safeIdx = Math.min(selectedVehicleIdx, Math.max(0, allVehicles.length - 1));
  const selectedVehicle = allVehicles[safeIdx];
  const vehicleDisplay = selectedVehicle
    ? [
        selectedVehicle.vehicle.brandText ?? selectedVehicle.brand?.name,
        selectedVehicle.vehicle.modelText ?? selectedVehicle.model?.name,
      ]
        .filter(Boolean)
        .join(" ") || "Meu Veículo"
    : "Meu Veículo";

  const stopWatch = useCallback(() => {
    if (watchIdRef.current != null) {
      const id = watchIdRef.current;
      watchIdRef.current = null;
      import("@/lib/native/location")
        .then(({ clearLocationWatch }) => clearLocationWatch(id))
        .catch(() => {});
    }
    if (timerRef.current != null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopWatch(), [stopWatch]);

  const startGPS = useCallback(async () => {
    // Reset buffers
    speedBufferRef.current = [];
    stableStopCountRef.current = 0;
    setPhaseSync("requesting");

    const { watchCurrentLocation } = await import("@/lib/native/location");
    watchIdRef.current = await watchCurrentLocation(
      (coords) => {
        const rawMs = coords.speed ?? 0;
        const rawKmh = Math.max(0, rawMs * MS_TO_KMH);
        setGpsAccuracy(coords.accuracy ?? null);

        // --- Smoothing: rolling average ---
        const buf = speedBufferRef.current;
        buf.push(rawKmh);
        if (buf.length > SMOOTH_WINDOW) buf.shift();
        const smoothKmh = buf.reduce((s, v) => s + v, 0) / buf.length;

        setDisplaySpeed(smoothKmh);

        const cur = phaseRef.current;

        // ── WAITING FOR STOP ──
        if (cur === "requesting" || cur === "waiting_stop") {
          if (smoothKmh < KMH_START) {
            stableStopCountRef.current += 1;
            if (stableStopCountRef.current >= STABLE_STOP_COUNT) {
              setPhaseSync("ready");
            } else {
              // still accumulating stable readings
              if (cur === "requesting") setPhaseSync("waiting_stop");
            }
          } else {
            stableStopCountRef.current = 0;
            setPhaseSync("waiting_stop");
          }
          return;
        }

        // ── READY — waiting for movement ──
        if (cur === "ready") {
          if (smoothKmh >= KMH_START) {
            // Car started moving — begin timer
            startTimeRef.current = Date.now();
            timerRef.current = setInterval(() => {
              setElapsedMs(Date.now() - startTimeRef.current!);
            }, 50);
            setPhaseSync("running");
          } else if (smoothKmh < KMH_START) {
            // Reset stable counter if they were moving a bit
            stableStopCountRef.current = STABLE_STOP_COUNT; // already stable
          }
          return;
        }

        // ── RUNNING — watching for 100 km/h ──
        if (cur === "running") {
          if (rawKmh >= KMH_TARGET) {
            // Use raw speed for target detection (don't let averaging delay the stop)
            const total = (Date.now() - startTimeRef.current!) / 1000;
            setFinalTime(total);
            setPhaseSync("done");
            stopWatch();
          }
        }
      },
      (message) => {
        setErrorMsg(message);
        setPhaseSync("error");
      },
    );
    if (watchIdRef.current == null) setPhaseSync("error");
  }, [setPhaseSync, stopWatch]);

  const reset = useCallback(() => {
    stopWatch();
    speedBufferRef.current = [];
    stableStopCountRef.current = 0;
    startTimeRef.current = null;
    setPhaseSync("idle");
    setDisplaySpeed(0);
    setElapsedMs(0);
    setFinalTime(null);
    setGpsAccuracy(null);
    setSaved(false);
  }, [stopWatch, setPhaseSync]);

  const handleSave = async () => {
    if (!finalTime || saved) return;
    try {
      await saveTest.mutateAsync({
        data: {
          vehicleDisplay,
          vehicleId: selectedVehicle?.vehicle.id ?? null,
          timeSeconds: finalTime,
          gpsAccuracy,
        },
      });
      setSaved(true);
      toast.success("Resultado salvo no ranking!");
      refetchRanking();
      refetchMy();
    } catch {
      toast.error("Erro ao salvar resultado");
    }
  };

  const fmtElapsed = (ms: number) => (ms / 1000).toFixed(2) + "s";
  const fmtFinal = (s: number) => s.toFixed(3) + "s";

  const activeInTest = phase === "requesting" || phase === "waiting_stop" || phase === "ready" || phase === "running";

  return (
    <div className="min-h-screen bg-background">
      <GarageNav showBack backLabel="Minha Garagem" backPath="/garagem" title="0–100 km/h" />

      {/* Tabs */}
      <div className="flex border-b border-border/40 bg-background sticky top-0 z-10">
        {(["test", "ranking", "my"] as const).map((t) => {
          const labels = { test: "Cronômetro", ranking: "Ranking", my: "Meus Testes" };
          const icons = {
            test: <Gauge className="w-3.5 h-3.5" />,
            ranking: <Trophy className="w-3.5 h-3.5" />,
            my: <Clock className="w-3.5 h-3.5" />,
          };
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-3 flex items-center justify-center gap-1.5 text-xs font-semibold transition-all border-b-2 ${
                tab === t
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {icons[t]} {labels[t]}
            </button>
          );
        })}
      </div>

      <div className="max-w-lg mx-auto px-4 py-6">
        <AnimatePresence mode="wait">

          {/* ══════════════ CRONÔMETRO ══════════════ */}
          {tab === "test" && (
            <motion.div key="test" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>

              {/* Vehicle selector — only when 2+ vehicles and test not running */}
              {allVehicles.length > 1 && !activeInTest && phase !== "done" && (
                <div className="mb-4">
                  <p className="text-muted-foreground text-xs font-medium mb-2">Veículo do teste:</p>
                  <div className="flex gap-2 flex-wrap">
                    {allVehicles.map((v, i) => {
                      const label = [
                        v.vehicle.brandText ?? v.brand?.name,
                        v.vehicle.modelText ?? v.model?.name,
                      ]
                        .filter(Boolean)
                        .join(" ") || "Veículo";
                      const active = i === safeIdx;
                      return (
                        <button
                          key={v.vehicle.id}
                          onClick={() => setSelectedVehicleIdx(i)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                            active
                              ? "bg-orange-500 text-white border-orange-500 shadow-sm"
                              : "bg-muted/60 text-muted-foreground border-border/50 hover:border-orange-400/60 hover:text-orange-400"
                          }`}
                        >
                          <Car className="w-3 h-3 shrink-0" />
                          <span className="max-w-[150px] truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Speedometer */}
              <div className="relative rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border border-white/10 shadow-xl p-8 mb-6 text-center overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(59,130,246,0.08),transparent_70%)] pointer-events-none" />

                {selectedVehicle && (
                  <p className="text-white/40 text-[11px] font-medium mb-2 truncate">{vehicleDisplay}</p>
                )}

                <p className="text-muted-foreground text-xs font-semibold uppercase tracking-widest mb-2">Velocidade GPS</p>
                <div className={`text-7xl font-black tabular-nums transition-colors duration-200 ${speedColor(displaySpeed)}`}>
                  {Math.round(displaySpeed)}
                </div>
                <p className="text-muted-foreground text-sm mt-1 mb-5">km/h</p>

                {/* Running / done timer */}
                {(phase === "running" || phase === "done") && (
                  <div className="text-4xl font-mono font-bold text-white tabular-nums mb-2">
                    {phase === "done" ? fmtFinal(finalTime!) : fmtElapsed(elapsedMs)}
                  </div>
                )}

                {/* Status badge */}
                <div className="mt-2">
                  {phase === "idle" && (
                    <Badge variant="outline" className="text-muted-foreground border-white/10">
                      Pronto para iniciar
                    </Badge>
                  )}
                  {phase === "requesting" && (
                    <Badge variant="outline" className="text-blue-400 border-blue-400/40 animate-pulse">
                      <MapPin className="w-3 h-3 mr-1" /> Obtendo sinal GPS...
                    </Badge>
                  )}
                  {phase === "waiting_stop" && (
                    <Badge variant="outline" className="text-yellow-400 border-yellow-400/40 animate-pulse">
                      ✋ Pare o veículo completamente
                    </Badge>
                  )}
                  {phase === "ready" && (
                    <Badge variant="outline" className="text-emerald-400 border-emerald-400/40 animate-pulse text-sm px-4 py-1">
                      <Zap className="w-3.5 h-3.5 mr-1" /> Pode ACELERAR!
                    </Badge>
                  )}
                  {phase === "running" && (
                    <Badge variant="outline" className="text-orange-400 border-orange-400/40">
                      <Zap className="w-3 h-3 mr-1" /> Medindo...
                    </Badge>
                  )}
                  {phase === "done" && (
                    <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-400/40">
                      <CheckCircle2 className="w-3 h-3 mr-1" /> 100 km/h atingido!
                    </Badge>
                  )}
                  {phase === "error" && (
                    <Badge className="bg-red-500/20 text-red-400 border border-red-400/40">
                      <AlertCircle className="w-3 h-3 mr-1" /> Erro de GPS
                    </Badge>
                  )}
                </div>

                {/* GPS accuracy */}
                {gpsAccuracy != null && phase !== "idle" && (
                  <p className="text-white/20 text-[10px] mt-3">Precisão ±{Math.round(gpsAccuracy)}m</p>
                )}
              </div>

              {/* Controls */}
              <div className="space-y-3">
                {phase === "idle" && (
                  <Button onClick={startGPS} className="w-full h-14 text-base font-bold bg-blue-600 hover:bg-blue-500">
                    <Gauge className="w-5 h-5 mr-2" /> Iniciar GPS
                  </Button>
                )}

                {activeInTest && (
                  <Button onClick={reset} variant="outline" className="w-full h-12">
                    <RotateCcw className="w-4 h-4 mr-2" /> Cancelar
                  </Button>
                )}

                {phase === "done" && (
                  <div className="space-y-2">
                    {user ? (
                      <Button
                        onClick={handleSave}
                        disabled={saved || saveTest.isPending}
                        className="w-full h-12 font-bold bg-emerald-600 hover:bg-emerald-500"
                      >
                        {saved ? (
                          <><CheckCircle2 className="w-4 h-4 mr-2" /> Salvo no ranking!</>
                        ) : saveTest.isPending ? (
                          "Salvando..."
                        ) : (
                          <><Trophy className="w-4 h-4 mr-2" /> Salvar no ranking</>
                        )}
                      </Button>
                    ) : (
                      <Button onClick={() => navigate("/garagem/entrar")} className="w-full h-12 font-bold">
                        <Trophy className="w-4 h-4 mr-2" /> Entrar para salvar no ranking
                      </Button>
                    )}
                    <Button onClick={reset} variant="outline" className="w-full h-10">
                      <RotateCcw className="w-4 h-4 mr-2" /> Novo teste
                    </Button>
                  </div>
                )}

                {phase === "error" && (
                  <div className="space-y-2">
                    <p className="text-red-400 text-sm text-center px-2">{errorMsg}</p>
                    <Button onClick={reset} variant="outline" className="w-full">
                      <RotateCcw className="w-4 h-4 mr-2" /> Tentar novamente
                    </Button>
                  </div>
                )}
              </div>

              {/* Instructions — only when idle or waiting */}
              {(phase === "idle" || phase === "requesting" || phase === "waiting_stop") && (
                <div className="mt-6 rounded-2xl bg-muted/40 border border-border/40 p-4 space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Como funciona</p>
                  {[
                    "Clique em Iniciar GPS e aguarde o sinal de satélite",
                    "Pare completamente o veículo e aguarde o aviso 'Pode ACELERAR!'",
                    "Pise fundo — o cronômetro inicia automaticamente ao detectar movimento",
                    "O timer para automaticamente ao atingir 100 km/h",
                  ].map((s, i) => (
                    <div key={i} className="flex items-start gap-3 text-xs text-muted-foreground">
                      <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 font-bold flex items-center justify-center shrink-0 text-[10px]">
                        {i + 1}
                      </span>
                      {s}
                    </div>
                  ))}
                  <p className="text-[10px] text-muted-foreground/50 pt-1">
                    ⚠️ Realize o teste somente em local seguro, permitido e sem tráfego.
                  </p>
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════ RANKING ══════════════ */}
          {tab === "ranking" && (
            <motion.div key="ranking" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="flex items-center gap-2 mb-1">
                <Trophy className="w-5 h-5 text-yellow-400" />
                <h2 className="text-base font-bold text-foreground">Ranking Global</h2>
              </div>
              <p className="text-muted-foreground text-xs mb-5">
                Melhor tempo 0–100 km/h por modelo, medido via GPS do celular.
              </p>

              {!ranking || ranking.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground/50">
                  <Trophy className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Nenhum resultado ainda.</p>
                  <p className="text-xs mt-1">Seja o primeiro a registrar!</p>
                  <Button onClick={() => setTab("test")} variant="outline" className="mt-4 mx-auto">
                    Fazer o primeiro teste
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {ranking.map((entry) => (
                    <motion.div
                      key={entry.position}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: (entry.position - 1) * 0.04 }}
                      className={`flex items-center gap-3 rounded-2xl border p-4 ${
                        entry.position <= 3
                          ? "bg-gradient-to-r from-yellow-500/5 to-transparent border-yellow-400/20"
                          : "bg-muted/30 border-border/40"
                      }`}
                    >
                      <div className="w-9 text-center font-black text-lg shrink-0">
                        {entry.position === 1 ? "🥇" : entry.position === 2 ? "🥈" : entry.position === 3 ? "🥉" : `#${entry.position}`}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground text-sm truncate">{entry.vehicleDisplay}</p>
                        {entry.gpsAccuracy != null && (
                          <p className="text-muted-foreground/40 text-[10px]">GPS ±{Math.round(entry.gpsAccuracy)}m</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`font-black text-2xl tabular-nums ${entry.position === 1 ? "text-yellow-400" : "text-foreground"}`}>
                          {entry.timeSeconds.toFixed(3)}
                          <span className="text-sm font-normal text-muted-foreground ml-0.5">s</span>
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════ MEUS TESTES ══════════════ */}
          {tab === "my" && (
            <motion.div key="my" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {!user ? (
                <div className="text-center py-16">
                  <Car className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
                  <p className="text-muted-foreground text-sm mb-4">Entre na conta para ver seus resultados.</p>
                  <Button onClick={() => navigate("/garagem/entrar")}>
                    Entrar na garagem
                  </Button>
                </div>
              ) : !myTests || myTests.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground/50">
                  <Gauge className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Você ainda não fez nenhum teste.</p>
                  <Button onClick={() => setTab("test")} variant="outline" className="mt-4">
                    Fazer meu primeiro teste
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {myTests.map((t, i) => (
                    <div key={t.id} className="flex items-center gap-3 rounded-2xl bg-muted/30 border border-border/40 p-4">
                      <div className="w-7 text-center text-muted-foreground/40 text-sm font-semibold shrink-0">#{i + 1}</div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground text-sm truncate">{t.vehicleDisplay}</p>
                        <p className="text-muted-foreground/50 text-[10px]">
                          {format(new Date(t.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-black text-2xl tabular-nums text-foreground">
                          {t.timeSeconds.toFixed(3)}
                          <span className="text-sm font-normal text-muted-foreground ml-0.5">s</span>
                        </p>
                        {t.gpsAccuracy != null && (
                          <p className="text-[10px] text-muted-foreground/40">±{Math.round(t.gpsAccuracy)}m</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
