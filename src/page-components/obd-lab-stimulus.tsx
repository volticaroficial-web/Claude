// Página do Laboratório Fase 2 — Estímulos Guiados.
// Executa estímulos curtos (idle, accel 0-60, AC, faróis), amostra a 5 Hz
// PIDs de referência (SAE Mode 01) + candidatos Mode 22 vindos da Fase 1,
// envia para o backend, e exibe hipóteses de rótulo da comunidade.
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, Beaker, Play, Square, Mic, MicOff, Loader2, Brain, ArrowRight } from "lucide-react";
import { useUserVehicles } from "@/hooks/use-garage";
import { useVinResolvedVehicle } from "@/hooks/use-vin-resolved-vehicle";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ObdThemeProvider } from "@/components/obd-pro/obd-theme-provider";
import { getObdConnection, getObdVehicleIdentification } from "@/lib/obd/live-session";
import { isLabBrandAllowed, LAB_BLOCKED_BRANDS } from "@/lib/obd/lab-scanner";
import { STIMULI, runStimulus, type StimulusType, type StimulusCandidate, type StimulusSample } from "@/lib/obd/stimulus-engine";
import { submitStimulusRun, getLabelHypotheses, type HypothesisRow } from "@/lib/obd/stimulus.functions";
import { getBrandAggregates } from "@/lib/obd/lab.functions";
import { getMode22EntriesForBrand } from "@/lib/obd/mode22-catalog";
import { brandFromText } from "@/lib/obd/manufacturer-protocols";
import { toast } from "sonner";

export default function ObdLabStimulusPage() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd_/laboratorio/estimulos" });
  const vehicleId = Number(params.id);
  return (
    <ObdThemeProvider vehicleId={vehicleId}>
      <Inner />
    </ObdThemeProvider>
  );
}

function speak(text: string) {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "pt-BR";
    u.rate = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch { /* silent */ }
}

function Inner() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd_/laboratorio/estimulos" });
  const navigate = useNavigate();
  const vehicleId = Number(params.id);
  const { data: vehicles } = useUserVehicles();
  const row = vehicles?.find((v) => v.vehicle.id === vehicleId);
  const garageBrand = (row?.vehicle.brandText ?? "").trim();
  const garageModel = (row?.vehicle.modelText ?? "").trim();
  const garageYear = row?.vehicle.purchaseYear ?? null;
  const resolved = useVinResolvedVehicle({ garageBrand, garageModel, garageYear });
  const brand = resolved.brand;
  const model = resolved.model;
  const year = resolved.year;


  // Fase 2 liberada para todas as marcas (restrição removida a pedido do usuário)
  void isLabBrandAllowed; void LAB_BLOCKED_BRANDS;
  const allowed = true;
  const blocked = false;

  const aggregatesFn = useServerFn(getBrandAggregates);
  const hypothesesFn = useServerFn(getLabelHypotheses);
  const submitFn = useServerFn(submitStimulusRun);

  const [candidates, setCandidates] = useState<StimulusCandidate[]>([]);
  const [candidatesSource, setCandidatesSource] = useState<"phase1" | "catalog" | "none">("none");
  const [hypotheses, setHypotheses] = useState<HypothesisRow[]>([]);
  const [voiceOn, setVoiceOn] = useState(true);
  const [accepted, setAccepted] = useState(false);
  const [currentType, setCurrentType] = useState<StimulusType | null>(null);
  const [progress, setProgress] = useState(0);
  const [sampleCount, setSampleCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Carrega candidatos: 1º Fase 1 (descobertos pela comunidade); fallback p/ catálogo curado da marca.
  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    aggregatesFn({ data: { brand: brand.toLowerCase(), model: model || null } })
      .then((rows) => {
        if (cancelled) return;
        if (rows.length > 0) {
          setCandidates(rows.slice(0, 80).map((r) => ({ ecuHeader: r.ecu_header, didHex: r.did_hex })));
          setCandidatesSource("phase1");
          return;
        }
        // Fallback: catálogo curado (DIDs validados publicamente por marca)
        const brandKey = brandFromText(brand);
        const entries = getMode22EntriesForBrand(brandKey);
        if (entries.length > 0) {
          // Dedup por header+didHex (catálogo pode repetir cmd com offsets diferentes)
          const seen = new Set<string>();
          const list: StimulusCandidate[] = [];
          for (const e of entries) {
            const didHex = e.cmd.replace(/^22/i, "").toUpperCase();
            const ecuHeader = (e.header ?? "7DF").toUpperCase();
            const k = `${ecuHeader}:${didHex}`;
            if (seen.has(k)) continue;
            seen.add(k);
            list.push({ ecuHeader, didHex });
          }
          setCandidates(list);
          setCandidatesSource("catalog");
        } else {
          setCandidates([]);
          setCandidatesSource("none");
        }
      })
      .catch(() => { /* silencioso */ });
    hypothesesFn({ data: { brand: brand.toLowerCase(), model: model || null } })
      .then((rows) => { if (!cancelled) setHypotheses(rows); })
      .catch(() => { /* silencioso */ });
    return () => { cancelled = true; };
  }, [allowed, brand, model, aggregatesFn, hypothesesFn]);

  const labelByKey = useMemo(() => {
    const m = new Map<string, HypothesisRow>();
    for (const h of hypotheses) m.set(`${h.ecu_header}:${h.did_hex}`, h);
    return m;
  }, [hypotheses]);

  async function executeStimulus(type: StimulusType) {
    const conn = getObdConnection();
    if (!conn) { toast.error("Conecte o OBD antes de iniciar."); return; }
    if (candidates.length === 0) {
      toast.error("Nenhum candidato Mode 22 disponível. Execute a varredura (Fase 1) primeiro.");
      return;
    }
    const def = STIMULI[type];
    setCurrentType(type);
    setProgress(0);
    setSampleCount(0);
    if (voiceOn) speak(def.narration);
    toast.message(def.title, { description: def.instruction, duration: 5000 });

    // Avisos especiais em estímulos com gatilho aos 5s/25s
    if (type === "ac_on" || type === "headlights_on") {
      setTimeout(() => voiceOn && speak(type === "ac_on" ? "Ligue o ar agora." : "Ligue o farol agora."), 5000);
      setTimeout(() => voiceOn && speak("Desligue agora."), 25000);
    }

    const controller = new AbortController();
    abortRef.current = controller;
    const start = Date.now();
    const tick = setInterval(() => {
      const elapsed = Date.now() - start;
      setProgress(Math.min(100, (elapsed / def.durationMs) * 100));
    }, 250);

    try {
      const result = await runStimulus({
        conn,
        stimulus: def,
        candidates,
        sampleHz: 5,
        signal: controller.signal,
        onTick: (_s: StimulusSample) => setSampleCount((c) => c + 1),
      });

      clearInterval(tick);
      setProgress(100);
      if (voiceOn) speak("Estímulo concluído.");

      if (result.samples.length < 10) {
        toast.error("Amostras insuficientes — verifique a conexão OBD.");
        return;
      }

      setSubmitting(true);
      const ident = getObdVehicleIdentification();
      const vin = ident?.vin ?? null;
      const sessionHash = `${vehicleId}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
      const res = await submitFn({
        data: {
          vehicleBrand: brand,
          vehicleModel: model || null,
          vehicleYear: year,
          vinPrefix: vin ? vin.slice(0, 8) : null,
          sessionHash,
          stimulusType: type,
          durationMs: def.durationMs,
          refPidsUsed: result.refPidsUsed,
          candidatesUsed: result.candidatesUsed,
          samples: result.samples.map((s) => ({ tMs: s.tMs, refValues: s.refValues, candidateValues: s.candidateValues })),
        },
      });
      if (!res.ok) {
        if (res.reason === "blocked_brand") toast.error("Marca já tem catálogo validado — envio bloqueado.");
        else if (res.reason === "rate_limited") toast.error("Limite diário de runs atingido.");
      } else {
        toast.success(`Run enviado: ${res.sampleCount} amostras consolidadas no catálogo coletivo.`);
      }
    } catch (e) {
      clearInterval(tick);
      toast.error(`Falha no estímulo: ${(e as Error).message}`);
    } finally {
      setSubmitting(false);
      setCurrentType(null);
      abortRef.current = null;
    }
  }

  function stop() { abortRef.current?.abort(); }

  return (
    <div className="min-h-screen obd-app-shell" style={{ background: "var(--obd-bg)", color: "var(--obd-fg)" }}>
      <header className="sticky top-0 z-40 backdrop-blur-xl" style={{ background: "color-mix(in oklab, var(--obd-bg) 92%, transparent)" }}>
        <div className="px-4 pt-3 pb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <button
            onClick={() => navigate({ to: "/garagem/veiculo/$id/obd/laboratorio", params: { id: String(vehicleId) } })}
            className="w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition"
            style={{ background: "color-mix(in oklab, var(--obd-surface) 80%, transparent)", border: "1px solid var(--obd-border)" }}
            aria-label="Voltar"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex flex-col items-center min-w-0">
            <span className="font-black tracking-[0.18em] text-[16px]" style={{ color: "#22c55e", textShadow: "0 0 18px rgba(34,197,94,0.5)" }}>
              ESTÍMULOS
            </span>
            <span className="text-[10px] font-black tracking-[0.14em]" style={{ color: "var(--obd-fg-muted)" }}>
              FASE 2 · {resolved.source === "vin" ? "VIN" : "GARAGEM"} · {brand || "—"} {model}
            </span>
          </div>
          <button
            onClick={() => setVoiceOn((v) => !v)}
            className="w-11 h-11 rounded-2xl flex items-center justify-center"
            style={{ background: voiceOn ? "rgba(34,197,94,.14)" : "transparent", border: "1px solid var(--obd-border)", color: voiceOn ? "#22c55e" : "var(--obd-fg-muted)" }}
            aria-label="Narração"
          >
            {voiceOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
          </button>
        </div>
      </header>

      <main className="px-4 pt-4 pb-12 space-y-4">
        {blocked && (
          <div className="rounded-2xl p-4 border" style={{ background: "rgba(239,68,68,.08)", borderColor: "rgba(239,68,68,.4)" }}>
            <p className="text-sm font-black">Marca com catálogo validado — Estímulos não aceitam submissões para preservar a qualidade.</p>
          </div>
        )}

        {!blocked && !allowed && (
          <div className="rounded-2xl p-4 border" style={{ background: "rgba(234,179,8,.08)", borderColor: "rgba(234,179,8,.4)" }}>
            <p className="text-sm font-black">Marca não habilitada no Laboratório.</p>
          </div>
        )}

        {allowed && candidates.length === 0 && (
          <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
            <p className="text-sm font-black">Sem candidatos Mode 22 nesta marca/modelo.</p>
            <p className="text-[12px]" style={{ color: "var(--obd-fg-muted)" }}>
              A Fase 2 correlaciona PIDs <b>já descobertos</b> na Fase 1. Rode a varredura primeiro.
            </p>
            <Link to="/garagem/veiculo/$id/obd/laboratorio" params={{ id: String(vehicleId) }}>
              <Button className="w-full" variant="outline">Ir para varredura (Fase 1) <ArrowRight className="w-4 h-4 ml-2" /></Button>
            </Link>
          </div>
        )}

        {allowed && candidates.length > 0 && candidatesSource === "catalog" && !accepted && (
          <div className="rounded-2xl p-3 text-[12px]" style={{ background: "rgba(34,197,94,.08)", border: "1px solid rgba(34,197,94,.35)", color: "var(--obd-fg-muted)" }}>
            Sem descobertas da Fase 1 para esta marca. Usando <b>catálogo curado</b> de {candidates.length} DIDs validados publicamente — a correlação ainda é estatística real (Pearson) sobre leituras do seu veículo.
          </div>
        )}

        {allowed && candidates.length > 0 && !accepted && (
          <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
            <p className="text-sm font-black">Como funciona — leia antes de iniciar.</p>
            <ul className="text-[12px] space-y-1.5" style={{ color: "var(--obd-fg-muted)" }}>
              <li>• Cada estímulo dura 20 a 35 segundos. O app amostra PIDs padrão (RPM, velocidade, tensão) junto com {candidates.length} candidatos Mode 22 a 5 Hz {candidatesSource === "catalog" ? "(catálogo curado da marca)" : "(descobertos na Fase 1)"}.</li>
              <li>• Estatística (Pearson r) cruza referência × candidato. PIDs com forte correlação recebem rótulo sugerido.</li>
              <li>• <b>Acelerar de 0 a 60</b>: só execute em local seguro e legal. Volte ao repouso depois.</li>
              <li>• <b>AC / Faróis</b>: parado e ligado. Acione o componente nos momentos indicados pela narração.</li>
              <li>• Tudo é leitura. Envio anônimo (marca, modelo, ano, prefixo do chassi).</li>
            </ul>
            <Button className="w-full" onClick={() => setAccepted(true)}>Entendi, mostrar estímulos</Button>
          </div>
        )}

        {allowed && accepted && candidates.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-3">
              {(Object.keys(STIMULI) as StimulusType[]).map((t) => {
                const s = STIMULI[t];
                const running = currentType === t;
                return (
                  <div key={t} className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-surface)", border: `1px solid ${running ? "#22c55e" : "var(--obd-border)"}` }}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-black text-sm">{s.title}</p>
                        <p className="text-[11px] mt-1" style={{ color: "var(--obd-fg-muted)" }}>{s.instruction}</p>
                      </div>
                      <span className="text-[10px] font-black tracking-wider px-2 py-1 rounded-md flex-shrink-0" style={{ background: "rgba(34,197,94,.14)", color: "#22c55e" }}>
                        {Math.round(s.durationMs / 1000)}s
                      </span>
                    </div>
                    {running ? (
                      <div className="space-y-2">
                        <Progress value={progress} />
                        <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>
                          <span><Loader2 className="w-3 h-3 inline animate-spin mr-1" />Amostrando ({sampleCount} amostras)</span>
                          <button onClick={stop} className="font-black" style={{ color: "#ef4444" }}>Parar</button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        className="w-full"
                        disabled={currentType !== null || submitting}
                        onClick={() => executeStimulus(t)}
                      >
                        <Play className="w-4 h-4 mr-2" /> Executar
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4" style={{ color: "#22c55e" }} />
                <p className="text-sm font-black">Rótulos sugeridos · comunidade · {brand}</p>
              </div>
              {hypotheses.length === 0 ? (
                <p className="text-[12px]" style={{ color: "var(--obd-fg-muted)" }}>
                  Sem hipóteses ainda. Os rótulos aparecem após o cron diário consolidar correlações suficientes (≥ 3 veículos, r ≥ 0,85).
                </p>
              ) : (
                <div className="max-h-[320px] overflow-y-auto">
                  <table className="w-full text-[12px]">
                    <thead>
                      <tr>
                        <th className="text-left px-2 py-1.5 font-black">DID</th>
                        <th className="text-left px-2 py-1.5 font-black">Header</th>
                        <th className="text-left px-2 py-1.5 font-black">Sugestão</th>
                        <th className="text-right px-2 py-1.5 font-black">r</th>
                        <th className="text-right px-2 py-1.5 font-black">N</th>
                        <th className="text-left px-2 py-1.5 font-black">Conf.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hypotheses.map((h) => (
                        <tr key={`${h.ecu_header}-${h.did_hex}-${h.reference_pid}`} style={{ borderTop: "1px solid var(--obd-border)" }}>
                          <td className="px-2 py-1.5 font-mono">{h.did_hex}</td>
                          <td className="px-2 py-1.5 font-mono">{h.ecu_header}</td>
                          <td className="px-2 py-1.5">{h.suggested_label}</td>
                          <td className="px-2 py-1.5 font-mono text-right">{Number(h.correlation_r).toFixed(2)}</td>
                          <td className="px-2 py-1.5 font-mono text-right">{h.vehicles_count}</td>
                          <td className="px-2 py-1.5"><ConfBadge c={h.confidence} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {labelByKey.size > 0 && (
                <p className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>
                  {labelByKey.size} DID(s) já rotulado(s) pela comunidade.
                </p>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function ConfBadge({ c }: { c: "high" | "medium" | "low" }) {
  const map = {
    high: { bg: "rgba(34,197,94,.18)", fg: "#22c55e", label: "ALTA" },
    medium: { bg: "rgba(234,179,8,.18)", fg: "#eab308", label: "MÉDIA" },
    low: { bg: "rgba(148,163,184,.18)", fg: "#94a3b8", label: "BAIXA" },
  } as const;
  const s = map[c];
  return <span className="text-[10px] font-black px-2 py-0.5 rounded-md" style={{ background: s.bg, color: s.fg }}>{s.label}</span>;
}
