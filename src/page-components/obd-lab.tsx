// Página do Laboratório OBD — Descobridor de PIDs Mode 22 (Fase 1).
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, Beaker, Play, Square, Upload, AlertTriangle, Loader2, Database, Trash2, ArrowRight, Brain } from "lucide-react";
import { useUserVehicles } from "@/hooks/use-garage";
import { useAuth } from "@/hooks/use-auth";
import { useVinResolvedVehicle } from "@/hooks/use-vin-resolved-vehicle";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ObdThemeProvider } from "@/components/obd-pro/obd-theme-provider";
import { getObdConnection, getObdVehicleIdentification } from "@/lib/obd/live-session";
import { scanMode22, LAB_BLOCKED_BRANDS, type LabDiscovery, type LabProgress, type LabBlock, DEFAULT_BLOCKS } from "@/lib/obd/lab-scanner";
import { submitPidDiscoveries, getBrandAggregates, deleteMyDiscoveries, type AggregateRow } from "@/lib/obd/lab.functions";
import { toast } from "sonner";
import { ExtendedReadingsCard } from "@/components/obd-pro/extended-readings-card";
import { CustomPidManager } from "@/components/obd-pro/custom-pid-manager";

export default function ObdLabPage() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd_/laboratorio" });
  const vehicleId = Number(params.id);
  return (
    <ObdThemeProvider vehicleId={vehicleId}>
      <ObdLabInner />
    </ObdThemeProvider>
  );
}

function ObdLabInner() {
  const params = useParams({ from: "/garagem/veiculo/$id/obd_/laboratorio" });
  const navigate = useNavigate();
  const vehicleId = Number(params.id);
  const { data: vehicles } = useUserVehicles();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const row = vehicles?.find((v) => v.vehicle.id === vehicleId);
  const garageBrand = (row?.vehicle.brandText ?? "").trim();
  const garageModel = (row?.vehicle.modelText ?? "").trim();
  const garageYear = row?.vehicle.purchaseYear ?? null;
  const resolved = useVinResolvedVehicle({ garageBrand, garageModel, garageYear });
  const brand = resolved.brand;
  const model = resolved.model;
  const year = resolved.year;

  const allowed = true;
  const blocked = !isAdmin && LAB_BLOCKED_BRANDS.has(brand.toLowerCase());

  const submitFn = useServerFn(submitPidDiscoveries);
  const aggregatesFn = useServerFn(getBrandAggregates);
  const deleteFn = useServerFn(deleteMyDiscoveries);

  const [accepted, setAccepted] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [blocks, setBlocks] = useState<LabBlock[]>(DEFAULT_BLOCKS);
  const [progress, setProgress] = useState<LabProgress | null>(null);
  const [discoveries, setDiscoveries] = useState<LabDiscovery[]>([]);
  const [aggregates, setAggregates] = useState<AggregateRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!allowed) return;
    aggregatesFn({ data: { brand: brand.toLowerCase(), model: model || null } })
      .then(setAggregates)
      .catch(() => { /* silencioso — agregados são extras */ });
  }, [allowed, brand, model, aggregatesFn]);

  const aggregateIndex = useMemo(() => {
    const m = new Map<string, AggregateRow>();
    for (const a of aggregates) m.set(`${a.ecu_header}:${a.did_hex}`, a);
    return m;
  }, [aggregates]);

  function toggleBlock(b: LabBlock) {
    setBlocks((prev) => prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]);
  }

  async function startScan() {
    const conn = getObdConnection();
    if (!conn) {
      toast.error("Conecte o OBD antes de iniciar a varredura.");
      return;
    }
    if (blocks.length === 0) {
      toast.error("Selecione ao menos um bloco de DIDs.");
      return;
    }
    setDiscoveries([]);
    setProgress(null);
    setScanning(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await scanMode22({
        conn,
        blocks,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
        onDiscovery: (d) => setDiscoveries((prev) => [...prev, d]),
      });
      toast.success("Varredura concluída.");
    } catch (e) {
      toast.error(`Falha na varredura: ${(e as Error).message}`);
    } finally {
      setScanning(false);
      abortRef.current = null;
    }
  }

  function stopScan() {
    abortRef.current?.abort();
  }

  async function submit() {
    if (discoveries.length === 0) return;
    setSubmitting(true);
    try {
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
          discoveries: discoveries.map((d) => ({
            didHex: d.didHex,
            ecuHeader: d.ecuHeader,
            responseRaw: d.responseRaw,
            responseLength: d.responseLength,
            valueObserved: d.valueObserved,
          })),
        },
      });
      if (res.reason === "blocked_brand") {
        toast.error("Esta marca já possui catálogo validado — envio bloqueado.");
      } else if (res.reason === "rate_limited") {
        toast.error("Limite diário de envios atingido. Tente novamente amanhã.");
      } else {
        toast.success(`${res.accepted} descoberta(s) enviada(s) ao catálogo coletivo.`);
        // Recarrega agregados
        const fresh = await aggregatesFn({ data: { brand: brand.toLowerCase(), model: model || null } });
        setAggregates(fresh);
      }
    } catch (e) {
      toast.error(`Falha ao enviar: ${(e as Error).message}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteMine() {
    if (!confirm("Remover todas as suas descobertas enviadas? Esta ação não pode ser desfeita.")) return;
    try {
      await deleteFn({ data: undefined });
      toast.success("Suas submissões foram removidas.");
    } catch (e) {
      toast.error(`Falha: ${(e as Error).message}`);
    }
  }

  return (
    <div className="min-h-screen obd-app-shell" style={{ background: "var(--obd-bg)", color: "var(--obd-fg)" }}>
      <header className="sticky top-0 z-40 backdrop-blur-xl" style={{ background: "color-mix(in oklab, var(--obd-bg) 92%, transparent)" }}>
        <div className="px-4 pt-3 pb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <button
            onClick={() => navigate({ to: "/garagem/veiculo/$id/obd", params: { id: String(vehicleId) } })}
            className="w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition"
            style={{ background: "color-mix(in oklab, var(--obd-surface) 80%, transparent)", border: "1px solid var(--obd-border)" }}
            aria-label="Voltar"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex flex-col items-center min-w-0">
            <span className="font-black tracking-[0.18em] text-[16px]" style={{ color: "#22c55e", textShadow: "0 0 18px rgba(34,197,94,0.5)" }}>
              LABORATÓRIO
            </span>
            <span className="text-[10px] font-black tracking-[0.14em]" style={{ color: "var(--obd-fg-muted)" }}>
              {resolved.source === "vin" ? "VIN" : "GARAGEM"} · {brand || "Sem marca"} {model}
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ background: "rgba(34,197,94,.14)", border: "1px solid #22c55e90", color: "#22c55e" }}>
            <Beaker className="w-5 h-5" />
          </div>
        </div>
      </header>

      <main className="px-4 pt-4 pb-12 space-y-4">
        {/* Aviso de contrato e bloqueios */}
        {blocked && false && (
          <div className="rounded-2xl p-4 border" style={{ background: "rgba(239,68,68,.08)", borderColor: "rgba(239,68,68,.4)" }}>
            <div className="flex gap-3">
              <AlertTriangle className="w-5 h-5 mt-0.5 text-red-400" />
              <div className="text-sm">
                <p className="font-black">Marca com catálogo validado.</p>
                <p style={{ color: "var(--obd-fg-muted)" }} className="mt-1">
                  {brand} já tem PIDs Mode 22 validados publicamente. Use os dados do catálogo oficial — o Laboratório não aceita submissões para esta marca para preservar a qualidade.
                </p>
              </div>
            </div>
          </div>
        )}

        {!blocked && !allowed && false && (
          <div className="rounded-2xl p-4 border" style={{ background: "rgba(234,179,8,.08)", borderColor: "rgba(234,179,8,.4)" }}>
            <div className="flex gap-3">
              <AlertTriangle className="w-5 h-5 mt-0.5 text-yellow-400" />
              <div className="text-sm">
                <p className="font-black">Marca não habilitada no Laboratório.</p>
                <p style={{ color: "var(--obd-fg-muted)" }} className="mt-1">
                  Por ora o Laboratório aceita apenas marcas sem catálogo público confiável (BYD, GWM, Chery, JAC, Geely, Zeekr, Leapmotor, XPeng, NIO, MG, Omoda). Confirme a marca cadastrada no veículo.
                </p>
              </div>
            </div>
          </div>
        )}

        {allowed && !accepted && (
          <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
            <p className="text-sm font-black">Recurso experimental — leia antes de usar.</p>
            <ul className="text-[12px] space-y-1.5" style={{ color: "var(--obd-fg-muted)" }}>
              <li>• Vamos varrer milhares de identificadores Mode 22 na sua ECU. A varredura pode demorar 3–15 minutos.</li>
              <li>• Mode 22 é <b>apenas leitura</b> — nada é escrito no veículo.</li>
              <li>• O envio para o catálogo coletivo é <b>opcional</b> e <b>anônimo</b>: vai marca, modelo, ano e prefixo do chassi (8 caracteres). Nunca seu nome, e-mail ou VIN completo.</li>
              <li>• Os dados ajudam a montar o catálogo de PIDs para marcas sem documentação pública.</li>
            </ul>
            <Button className="w-full" onClick={() => setAccepted(true)}>
              Entendi, ativar o Laboratório
            </Button>
          </div>
        )}

        {allowed && accepted && (
          <>
            {/* Fase 2 — botão para estímulos guiados */}
            <button
              type="button"
              onClick={() => navigate({ to: "/garagem/veiculo/$id/obd/laboratorio/estimulos", params: { id: String(vehicleId) } })}
              className="w-full text-left rounded-2xl p-4 flex items-center gap-3 active:scale-[0.99] transition cursor-pointer"
              style={{ background: "var(--obd-surface)", border: "1px solid #22c55e60" }}
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(34,197,94,.14)", color: "#22c55e" }}>
                <Brain className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black">Fase 2 · Estímulos guiados</p>
                <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>Descubra o significado dos DIDs por correlação real</p>
              </div>
              <ArrowRight className="w-4 h-4" style={{ color: "var(--obd-fg-muted)" }} />
            </button>

            {/* Blocos */}
            <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
              <p className="text-[11px] font-black tracking-[0.2em] uppercase" style={{ color: "var(--obd-fg-muted)" }}>Blocos a varrer</p>
              <div className="flex flex-wrap gap-2">
                {DEFAULT_BLOCKS.map((b) => {
                  const on = blocks.includes(b);
                  return (
                    <button
                      key={b}
                      type="button"
                      disabled={scanning}
                      onClick={() => toggleBlock(b)}
                      className="px-3 py-2 rounded-xl text-xs font-black tracking-wider"
                      style={{
                        background: on ? "rgba(34,197,94,.18)" : "transparent",
                        border: `1px solid ${on ? "#22c55e" : "var(--obd-border)"}`,
                        color: on ? "#22c55e" : "var(--obd-fg)",
                      }}
                    >
                      22{b}xx
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>
                Cada bloco = 256 DIDs × 5 headers (~1280 testes). Estimativa: ~{Math.round((blocks.length * 256 * 5 * 0.32) / 60)} min.
              </p>
              <div className="flex gap-2">
                {!scanning ? (
                  <Button className="flex-1" onClick={startScan}>
                    <Play className="w-4 h-4 mr-2" /> Iniciar varredura
                  </Button>
                ) : (
                  <Button className="flex-1" variant="destructive" onClick={stopScan}>
                    <Square className="w-4 h-4 mr-2" /> Parar
                  </Button>
                )}
              </div>
            </div>

            {/* Leituras Mode 22 + PIDs customizados — movidos da aba Diagnóstico */}
            <ExtendedReadingsCard brandText={brand} vehicleId={vehicleId} />
            <CustomPidManager vehicleId={vehicleId} />



            {/* Progresso */}
            {progress && (
              <div className="rounded-2xl p-4 space-y-2" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: "var(--obd-fg-muted)" }}>
                    {progress.testedDids} / {progress.totalDids} DIDs · {progress.respondedDids} respostas
                  </span>
                  <span className="font-black" style={{ color: "#22c55e" }}>
                    {scanning ? <Loader2 className="w-3 h-3 inline animate-spin" /> : null} 22{progress.currentDid} @ {progress.currentHeader}
                  </span>
                </div>
                <Progress value={(progress.testedDids / Math.max(progress.totalDids, 1)) * 100} />
              </div>
            )}

            {/* Resultados */}
            {discoveries.length > 0 && (
              <div className="rounded-2xl overflow-hidden" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
                <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: "1px solid var(--obd-border)" }}>
                  <p className="text-sm font-black">{discoveries.length} DID(s) respondeu(eram)</p>
                  <Button size="sm" disabled={submitting || scanning} onClick={submit}>
                    {submitting ? <Loader2 className="w-3 h-3 mr-2 animate-spin" /> : <Upload className="w-3 h-3 mr-2" />}
                    Enviar ao catálogo
                  </Button>
                </div>
                <div className="max-h-[420px] overflow-y-auto">
                  <table className="w-full text-[12px]">
                    <thead style={{ background: "color-mix(in oklab, var(--obd-surface) 80%, transparent)" }}>
                      <tr>
                        <th className="text-left px-3 py-2 font-black">DID</th>
                        <th className="text-left px-3 py-2 font-black">Header</th>
                        <th className="text-left px-3 py-2 font-black">Bytes</th>
                        <th className="text-left px-3 py-2 font-black">Hex</th>
                        <th className="text-left px-3 py-2 font-black">Comunidade</th>
                      </tr>
                    </thead>
                    <tbody>
                      {discoveries.map((d) => {
                        const agg = aggregateIndex.get(`${d.ecuHeader}:${d.didHex}`);
                        return (
                          <tr key={`${d.ecuHeader}-${d.didHex}`} style={{ borderTop: "1px solid var(--obd-border)" }}>
                            <td className="px-3 py-2 font-mono">{d.didHex}</td>
                            <td className="px-3 py-2 font-mono">{d.ecuHeader}</td>
                            <td className="px-3 py-2">{d.responseLength}</td>
                            <td className="px-3 py-2 font-mono text-[10px] truncate max-w-[120px]" title={d.responseRaw}>{d.responseRaw}</td>
                            <td className="px-3 py-2">
                              {agg ? (
                                <ConfidenceBadge c={agg.confidence} n={agg.unique_vehicles_count} />
                              ) : (
                                <span className="text-[10px] px-2 py-0.5 rounded-md" style={{ background: "rgba(34,197,94,.12)", color: "#22c55e" }}>NOVO</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Catálogo coletivo */}
            <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4" style={{ color: "#22c55e" }} />
                  <p className="text-sm font-black">Catálogo coletivo · {brand}</p>
                </div>
                <button type="button" onClick={deleteMine} className="text-[10px] font-black flex items-center gap-1" style={{ color: "#ef4444" }}>
                  <Trash2 className="w-3 h-3" /> Remover minhas submissões
                </button>
              </div>
              {aggregates.length === 0 ? (
                <p className="text-[12px]" style={{ color: "var(--obd-fg-muted)" }}>
                  Sem descobertas registradas ainda para esta marca. Suas leituras serão as primeiras a alimentar o catálogo.
                </p>
              ) : (
                <div className="max-h-[260px] overflow-y-auto">
                  <table className="w-full text-[12px]">
                    <thead>
                      <tr>
                        <th className="text-left px-2 py-1.5 font-black">DID</th>
                        <th className="text-left px-2 py-1.5 font-black">Header</th>
                        <th className="text-left px-2 py-1.5 font-black">Veículos</th>
                        <th className="text-left px-2 py-1.5 font-black">Média</th>
                        <th className="text-left px-2 py-1.5 font-black">Confiança</th>
                      </tr>
                    </thead>
                    <tbody>
                      {aggregates.map((a) => (
                        <tr key={`${a.ecu_header}-${a.did_hex}`} style={{ borderTop: "1px solid var(--obd-border)" }}>
                          <td className="px-2 py-1.5 font-mono">{a.did_hex}</td>
                          <td className="px-2 py-1.5 font-mono">{a.ecu_header}</td>
                          <td className="px-2 py-1.5">{a.unique_vehicles_count}</td>
                          <td className="px-2 py-1.5 font-mono">{a.value_mean != null ? Number(a.value_mean).toFixed(1) : "—"}</td>
                          <td className="px-2 py-1.5"><ConfidenceBadge c={a.confidence} n={a.unique_vehicles_count} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function ConfidenceBadge({ c, n }: { c: AggregateRow["confidence"]; n: number }) {
  const map = {
    high: { bg: "rgba(34,197,94,.18)", fg: "#22c55e", label: "ALTA" },
    medium: { bg: "rgba(234,179,8,.18)", fg: "#eab308", label: "MÉDIA" },
    low: { bg: "rgba(148,163,184,.18)", fg: "#94a3b8", label: "BAIXA" },
    insufficient: { bg: "rgba(148,163,184,.12)", fg: "#94a3b8", label: "INSUF." },
  } as const;
  const s = map[c];
  return (
    <span className="text-[10px] font-black px-2 py-0.5 rounded-md" style={{ background: s.bg, color: s.fg }}>
      {s.label} · {n}
    </span>
  );
}
