// Painel de saúde da bateria — somente dados REAIS lidos da ECU.
// Regra inviolável (mem://constraints/obd-seriousness):
//   nada de fórmulas inventadas, valores demo ou estimativas de células.
//   PID sem leitura mostra estado explícito ("Sem leitura" / "Não suportado").
//
// Fontes de dados:
//   • 12V (todos os veículos) — PID SAE 0142 (tensão do módulo de controle).
//   • HV/Pack (BEV/PHEV/HEV) — Mode 22 do catálogo público da marca
//     (src/lib/obd/mode22-catalog.ts): SoC real, SoH, e o que mais a marca
//     publicar. PIDs sem suporte ficam marcados notAvailable=true.
//
// Interpretação:
//   • 12V → faixas elétricas oficiais (descarregada / fraca / saudável / carregando).
//   • HV  → delta entre células, SoH, alertas claros em português,
//     SEMPRE baseados apenas no que efetivamente respondeu.

import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Battery, BatteryCharging, BatteryWarning, RefreshCcw, Loader2, AlertTriangle, Info, ShieldAlert, Flag, Check } from "lucide-react";
import {
  subscribeObdMode22,
  subscribeObdIdentification,
  subscribeObdLive,
  getObdLiveSnapshot,
  probeObdMode22,
  type Mode22Reading,
  type ObdVehicleIdentification,
} from "@/lib/obd/live-session";
import { listCustomPids } from "@/lib/obd/custom-pids.functions";
import { HV_COVERAGE_MATRIX, hasCommunityForBrand, type HvCoverageLevel } from "@/lib/obd/mode22-catalog";
import { wmiToBrand, brandFromText } from "@/lib/obd/manufacturer-protocols";
import { getHvSettings, setHvOptIn, reportHvReading } from "@/lib/obd/hv-community.functions";
import type { PowertrainInfo } from "@/lib/obd-powertrain";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { SohHistoryChart } from "@/components/obd-pro/soh-history-chart";

type Props = {
  vehicleId: number;
  brandText: string | null;
  powertrain: PowertrainInfo;
};

type V12Status = "no-reading" | "discharged" | "weak" | "healthy" | "charging" | "overcharge";

const V12_BANDS: Array<{ test: (v: number) => boolean; status: V12Status; label: string; color: string; advice: string }> = [
  { test: (v) => v < 11.8,  status: "discharged", label: "Descarregada",       color: "#ef4444", advice: "Bateria descarregada — risco de não dar partida. Carregue ou substitua." },
  { test: (v) => v < 12.4,  status: "weak",       label: "Fraca",              color: "#f59e0b", advice: "Tensão abaixo do ideal. Verifique alternador, correia e idade da bateria." },
  { test: (v) => v < 13.0,  status: "healthy",    label: "Saudável (parada)",  color: "#22c55e", advice: "Bateria em repouso saudável. Faixa típica com o motor desligado." },
  { test: (v) => v <= 14.7, status: "charging",   label: "Carregando",         color: "#22d3ee", advice: "Alternador entregando carga. Faixa normal com o motor ligado." },
  { test: () => true,       status: "overcharge", label: "Tensão excessiva",   color: "#ef4444", advice: "Tensão acima de 14,7 V — regulador do alternador pode estar defeituoso." },
];

function interpret12V(volts: number) {
  return V12_BANDS.find((b) => b.test(volts))!;
}

function findReading(rows: Mode22Reading[], labelMatch: RegExp) {
  return rows.find((r) => labelMatch.test(r.label));
}

export function BatteryHealthPanel({ vehicleId, brandText, powertrain }: Props) {
  const fetchCustoms = useServerFn(listCustomPids);
  const loadHvSettings = useServerFn(getHvSettings);
  const saveHvOptIn = useServerFn(setHvOptIn);
  const sendReport = useServerFn(reportHvReading);
  const [rows, setRows] = useState<Mode22Reading[]>([]);
  const [ident, setIdent] = useState<ObdVehicleIdentification | null>(null);
  const [v12, setV12] = useState<number | null>(null);
  const [v12Age, setV12Age] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [optIn, setOptIn] = useState(false);
  const [optInLoading, setOptInLoading] = useState(false);
  const [reportingKey, setReportingKey] = useState<string | null>(null);
  const [reportNote, setReportNote] = useState("");
  const [reportSent, setReportSent] = useState<Set<string>>(new Set());

  // Resolve brand key (prioriza VIN, fallback p/ texto cadastrado).
  const brandFromVin = ident?.vin ? wmiToBrand(ident.vin)?.brand ?? null : null;
  const brandKey = brandFromVin ?? brandFromText(brandText ?? null);
  const brandHasCommunity = hasCommunityForBrand(brandKey);

  useEffect(() => {
    const offMode22 = subscribeObdMode22(setRows);
    const offIdent = subscribeObdIdentification(setIdent);
    const apply = () => {
      const snap = getObdLiveSnapshot();
      const r = snap.pids["0142"];
      setV12(r?.value ?? null);
      setV12Age(r?.lastSuccessTs ?? null);
    };
    apply();
    const offLive = subscribeObdLive(({ pid }) => { if (pid.toUpperCase() === "0142") apply(); });
    const i = window.setInterval(apply, 2000);
    return () => { offMode22(); offIdent(); offLive(); window.clearInterval(i); };
  }, []);

  // Carrega preferência salva
  useEffect(() => {
    let cancelled = false;
    loadHvSettings({ data: { vehicleId } })
      .then((res) => { if (!cancelled) setOptIn(!!res.optIn); })
      .catch(() => { /* sem permissão / não autenticado */ });
    return () => { cancelled = true; };
  }, [vehicleId, loadHvSettings]);

  const handleToggleOptIn = useCallback(async (next: boolean) => {
    setOptInLoading(true);
    try {
      await saveHvOptIn({ data: { vehicleId, optIn: next } });
      setOptIn(next);
      toast({
        title: next ? "Fórmulas não oficiais ativadas" : "Fórmulas não oficiais desativadas",
        description: next
          ? "Você verá leituras marcadas como NÃO OFICIAIS. Use apenas como referência."
          : "Apenas dados validados serão mostrados.",
      });
    } catch (e) {
      toast({ title: "Não foi possível salvar", description: (e as Error).message, variant: "destructive" });
    } finally {
      setOptInLoading(false);
    }
  }, [vehicleId, saveHvOptIn]);

  const handleRead = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetchCustoms({ data: { vehicleId } });
      const customs = (res.items ?? []).filter((p) => p.active);
      await probeObdMode22({ brand: brandKey, customs, includeCommunity: optIn });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [fetchCustoms, vehicleId, brandKey, optIn]);

  const handleReport = useCallback(async (r: Mode22Reading) => {
    try {
      await sendReport({
        data: {
          vehicleId,
          brand: brandKey ?? null,
          cmd: r.cmd,
          label: r.label,
          unit: r.unit ?? null,
          reportedValue: r.value ?? null,
          tier: (r.tier ?? "official") as "official" | "community",
          note: reportNote.trim() || null,
        },
      });
      setReportSent((s) => new Set(s).add(r.key));
      setReportingKey(null);
      setReportNote("");
      toast({ title: "Obrigado pelo relato", description: "Vamos usar isso para refinar o catálogo." });
    } catch (e) {
      toast({ title: "Falha ao enviar", description: (e as Error).message, variant: "destructive" });
    }
  }, [sendReport, vehicleId, brandKey, reportNote]);


  // HV readings (Mode 22 catálogo)
  const hvSoc = findReading(rows, /soc/i);
  const hvSoh = findReading(rows, /soh/i);
  const hvVoltage = findReading(rows, /tens[ãa]o.*(pack|pacote)/i);
  const hvCurrent = findReading(rows, /corrente/i);
  const hvTempMin = findReading(rows, /temp.*m[íi]n/i);
  const hvTempMax = findReading(rows, /temp.*m[áa]x/i);
  const hvCellDelta = findReading(rows, /delta|desbalan|diferen/i);
  const hvCycles = findReading(rows, /ciclo/i);
  const allHvRows = rows; // mostra tudo que veio do catálogo da marca

  const v12Info = v12 != null ? interpret12V(v12) : null;
  const v12AgeSec = v12Age ? Math.max(0, Math.round((Date.now() - v12Age) / 1000)) : null;

  // Alertas reais (somente se temos dados)
  const alerts: Array<{ level: "warn" | "danger"; msg: string }> = [];
  if (v12Info && (v12Info.status === "discharged" || v12Info.status === "weak" || v12Info.status === "overcharge")) {
    alerts.push({ level: v12Info.status === "weak" ? "warn" : "danger", msg: `12V: ${v12Info.advice}` });
  }
  if (hvCellDelta?.value != null) {
    const mv = hvCellDelta.unit?.toLowerCase().includes("v") && hvCellDelta.value < 1
      ? hvCellDelta.value * 1000
      : hvCellDelta.value;
    if (mv >= 50) alerts.push({ level: "danger", msg: `Delta entre células: ${mv.toFixed(0)} mV — possível desequilíbrio do pack.` });
    else if (mv >= 30) alerts.push({ level: "warn", msg: `Delta entre células: ${mv.toFixed(0)} mV — monitore evolução.` });
  }
  if (hvSoh?.value != null) {
    if (hvSoh.value < 70) alerts.push({ level: "danger", msg: `SoH em ${hvSoh.value.toFixed(0)}% — degradação severa do pacote.` });
    else if (hvSoh.value < 80) alerts.push({ level: "warn", msg: `SoH em ${hvSoh.value.toFixed(0)}% — degradação acima do esperado.` });
  }
  if (hvTempMax?.value != null && hvTempMax.value >= 45) {
    alerts.push({ level: hvTempMax.value >= 55 ? "danger" : "warn", msg: `Temperatura máxima do pack: ${hvTempMax.value.toFixed(0)}°C.` });
  }

  return (
    <div className="space-y-4">
      {/* 12V — todos os veículos */}
      <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-card)", border: "1px solid var(--obd-border)" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Battery className="w-4 h-4" style={{ color: "var(--obd-accent)" }} />
            <h3 className="text-sm font-bold" style={{ color: "var(--obd-fg)" }}>Bateria 12V (auxiliar)</h3>
          </div>
          <span className="text-[10px] font-mono" style={{ color: "var(--obd-fg-muted)" }}>PID 0142</span>
        </div>
        {v12 == null ? (
          <p className="text-xs" style={{ color: "var(--obd-fg-muted)" }}>Sem leitura — conecte o OBD2 e aguarde a primeira amostra do PID 0142.</p>
        ) : (
          <>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black tabular-nums" style={{ color: v12Info!.color }}>{v12.toFixed(2)}</span>
              <span className="text-sm font-bold" style={{ color: "var(--obd-fg-muted)" }}>V</span>
              <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-md" style={{ background: `${v12Info!.color}1f`, color: v12Info!.color }}>{v12Info!.label.toUpperCase()}</span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--obd-fg-muted)" }}>{v12Info!.advice}</p>
            <p className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>
              Atualizada há {v12AgeSec ?? "?"}s · faixas SAE: ≤11,8 descarregada · 11,8–12,4 fraca · 12,4–13,0 saudável · 13,2–14,7 carregando
            </p>
          </>
        )}
      </div>

      {/* Opt-in para fórmulas community quando a marca tem entradas não oficiais */}
      {powertrain.hasBattery && brandHasCommunity && (
        <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-card)", border: "1px solid #f59e0b80" }}>
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "#f59e0b" }} />
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold" style={{ color: "var(--obd-fg)" }}>Fórmulas não oficiais disponíveis</h3>
              <p className="text-[11px] mt-1 leading-relaxed" style={{ color: "var(--obd-fg-muted)" }}>
                Para a marca deste veículo (<strong>{brandKey?.toUpperCase()}</strong>) não existe fonte pública validada.
                Temos as <strong>melhores fórmulas conhecidas da comunidade</strong>, mas <strong>não são confirmadas</strong> e podem mostrar valores errados.
                Você pode ativar para ver — sempre marcadas como <em>NÃO OFICIAL</em> — ou manter desligado.
              </p>
            </div>
            <Switch checked={optIn} disabled={optInLoading} onCheckedChange={handleToggleOptIn} />
          </div>
        </div>
      )}

      {/* HV — só faz sentido para BEV/PHEV/HEV */}
      {powertrain.hasBattery && (
        <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-card)", border: "1px solid var(--obd-border)" }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BatteryCharging className="w-4 h-4" style={{ color: "var(--obd-accent)" }} />
              <h3 className="text-sm font-bold" style={{ color: "var(--obd-fg)" }}>Bateria de tração (HV)</h3>
            </div>
            <button
              type="button"
              onClick={handleRead}
              disabled={busy}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full transition-opacity disabled:opacity-50"
              style={{ background: "var(--obd-accent-soft)", color: "var(--obd-accent)" }}
            >
              {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCcw className="w-3 h-3" />}
              {busy ? "Lendo BMS..." : "Ler BMS agora"}
            </button>
          </div>

          {error && (
            <div className="flex gap-2 items-start text-xs p-2 rounded-lg" style={{ background: "rgba(239,68,68,.1)", color: "#ef4444" }}>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {allHvRows.length === 0 && !busy && (
            <div className="flex gap-2 items-start text-xs p-3 rounded-lg" style={{ background: "var(--obd-surface)", color: "var(--obd-fg-muted)" }}>
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Os dados do BMS (SoC, SoH, tensão de pack, temperaturas) vêm via Mode 22 do catálogo público da marca.
                Toque em <strong>Ler BMS agora</strong> para tentar uma leitura. PIDs que a sua ECU não suportar ficarão marcados explicitamente.
              </span>
            </div>
          )}

          {allHvRows.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <HvStat label="SoC real" r={hvSoc} color="#22c55e" />
              <HvStat label="SoH" r={hvSoh} color="#22d3ee" />
              <HvStat label="Tensão do pack" r={hvVoltage} color="#a78bfa" />
              <HvStat label="Corrente" r={hvCurrent} color="#f59e0b" />
              <HvStat label="Temp. mín" r={hvTempMin} color="#22d3ee" />
              <HvStat label="Temp. máx" r={hvTempMax} color="#ef4444" />
              <HvStat label="Δ células" r={hvCellDelta} color="#eab308" />
              <HvStat label="Ciclos" r={hvCycles} color="#94a3b8" />
            </div>
          )}

          {/* Lista completa — com badge tier + botão "relatar leitura errada" */}
          {allHvRows.length > 0 && (
            <details className="text-[11px]" open>
              <summary className="cursor-pointer font-semibold" style={{ color: "var(--obd-fg-muted)" }}>
                Ver todas as leituras Mode 22 ({allHvRows.length})
              </summary>
              <div className="mt-2 space-y-1">
                {allHvRows.map((r) => {
                  const isCommunity = r.tier === "community";
                  const sent = reportSent.has(r.key);
                  const open = reportingKey === r.key;
                  return (
                    <div key={r.key} className="p-1.5 rounded-md space-y-1" style={{ background: "var(--obd-surface)", border: isCommunity ? "1px solid #f59e0b66" : "1px solid transparent" }}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span className="truncate" style={{ color: "var(--obd-fg)" }}>{r.label}</span>
                          {isCommunity && (
                            <span className="text-[8px] font-black uppercase tracking-wider px-1 py-0.5 rounded shrink-0" style={{ color: "#f59e0b", background: "rgba(245,158,11,.15)" }}>
                              Não oficial
                            </span>
                          )}
                        </div>
                        <span className="font-mono tabular-nums shrink-0" style={{ color: r.notAvailable ? "var(--obd-fg-muted)" : isCommunity ? "#f59e0b" : "var(--obd-accent)" }}>
                          {r.notAvailable || r.value == null ? "Não suportado" : `${r.value.toFixed(r.value % 1 === 0 ? 0 : 2)} ${r.unit}`}
                        </span>
                        {!r.notAvailable && r.value != null && !sent && (
                          <button
                            type="button"
                            onClick={() => { setReportingKey(open ? null : r.key); setReportNote(""); }}
                            className="text-[10px] flex items-center gap-1 px-1.5 py-0.5 rounded hover:opacity-80"
                            style={{ color: "var(--obd-fg-muted)" }}
                            title="Relatar leitura incorreta"
                          >
                            <Flag className="w-3 h-3" />
                          </button>
                        )}
                        {sent && (
                          <span className="text-[10px] flex items-center gap-1" style={{ color: "#22c55e" }}>
                            <Check className="w-3 h-3" /> enviado
                          </span>
                        )}
                      </div>
                      {open && (
                        <div className="pt-1 space-y-1">
                          <textarea
                            value={reportNote}
                            onChange={(e) => setReportNote(e.target.value)}
                            maxLength={500}
                            placeholder="O que parece errado? (opcional — ex: SoC mostrando 12% mas painel mostra 85%)"
                            className="w-full text-[11px] p-1.5 rounded border bg-transparent"
                            style={{ borderColor: "var(--obd-border)", color: "var(--obd-fg)" }}
                            rows={2}
                          />
                          <div className="flex gap-1.5 justify-end">
                            <button type="button" onClick={() => setReportingKey(null)} className="text-[10px] px-2 py-1 rounded" style={{ color: "var(--obd-fg-muted)" }}>Cancelar</button>
                            <button type="button" onClick={() => handleReport(r)} className="text-[10px] font-bold px-2 py-1 rounded" style={{ background: "var(--obd-accent-soft)", color: "var(--obd-accent)" }}>Enviar relato</button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </details>
          )}
        </div>
      )}

      {/* Alertas — somente reais */}
      {alerts.length > 0 && (
        <div className="rounded-2xl p-4 space-y-2" style={{ background: "var(--obd-card)", border: "1px solid var(--obd-border)" }}>
          <div className="flex items-center gap-2">
            <BatteryWarning className="w-4 h-4" style={{ color: "#f59e0b" }} />
            <h3 className="text-sm font-bold" style={{ color: "var(--obd-fg)" }}>Diagnóstico</h3>
          </div>
          {alerts.map((a, i) => (
            <div key={i} className="flex gap-2 text-xs p-2 rounded-lg" style={{ background: a.level === "danger" ? "rgba(239,68,68,.1)" : "rgba(245,158,11,.1)", color: a.level === "danger" ? "#ef4444" : "#f59e0b" }}>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{a.msg}</span>
            </div>
          ))}
        </div>
      )}

      {/* Histórico de SoH — só plota leituras Mode 22 reais */}
      {powertrain.type !== "ICE" && (
        <div className="rounded-2xl p-2" style={{ background: "var(--obd-card)", border: "1px solid var(--obd-border)" }}>
          <SohHistoryChart vehicleId={vehicleId} />
        </div>
      )}

      {/* Cobertura HV por marca — transparência pública */}
      <CoverageMatrix />
    </div>
  );
}

const COVERAGE_META: Record<HvCoverageLevel, { label: string; color: string; bg: string }> = {
  full:      { label: "Completo",     color: "#22c55e", bg: "rgba(34,197,94,.12)" },
  partial:   { label: "Parcial",      color: "#22d3ee", bg: "rgba(34,211,238,.12)" },
  community: { label: "Não oficial",  color: "#f59e0b", bg: "rgba(245,158,11,.12)" },
  none:      { label: "Sem fonte",    color: "#94a3b8", bg: "rgba(148,163,184,.12)" },
};

function CoverageMatrix() {
  return (
    <details className="rounded-2xl p-4" style={{ background: "var(--obd-card)", border: "1px solid var(--obd-border)" }}>
      <summary className="cursor-pointer flex items-center gap-2 text-sm font-bold" style={{ color: "var(--obd-fg)" }}>
        <Info className="w-4 h-4" style={{ color: "var(--obd-accent)" }} />
        Cobertura HV por marca (fontes públicas)
      </summary>
      <p className="text-[11px] mt-2 mb-3 leading-relaxed" style={{ color: "var(--obd-fg-muted)" }}>
        A VoltiCar só lê o BMS quando existe fórmula pública auditável (Dr. Prius, CanZE, EVNotify, etc.).
        Marcas sem fonte confiável aparecem como <strong>"Não suportado"</strong> — nunca inventamos valor.
      </p>
      <div className="space-y-1.5">
        {HV_COVERAGE_MATRIX.map((row) => {
          const meta = COVERAGE_META[row.level];
          return (
            <div key={row.brand} className="p-2 rounded-lg" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold truncate" style={{ color: "var(--obd-fg)" }}>{row.brand}</span>
                <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md shrink-0" style={{ color: meta.color, background: meta.bg }}>
                  {meta.label}
                </span>
              </div>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--obd-fg-muted)" }}>{row.models}</p>
              <p className="text-[10px] mt-0.5 font-mono" style={{ color: "var(--obd-fg-muted)" }}>
                {row.source !== "—" ? `Fonte: ${row.source}` : row.note}
              </p>
            </div>
          );
        })}
      </div>
    </details>
  );
}

function HvStat({ label, r, color }: { label: string; r: Mode22Reading | undefined; color: string }) {
  const available = r && !r.notAvailable && r.value != null;
  return (
    <div className="rounded-xl p-2.5" style={{ background: "var(--obd-surface)", border: "1px solid var(--obd-border)" }}>
      <p className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--obd-fg-muted)" }}>{label}</p>
      {available ? (
        <p className="text-lg font-black tabular-nums" style={{ color }}>
          {r!.value!.toFixed(r!.value! % 1 === 0 ? 0 : 1)}
          <span className="text-[10px] font-bold ml-1" style={{ color: "var(--obd-fg-muted)" }}>{r!.unit}</span>
        </p>
      ) : (
        <p className="text-[11px] font-semibold" style={{ color: "var(--obd-fg-muted)" }}>
          {r ? "Não suportado" : "Sem leitura"}
        </p>
      )}
    </div>
  );
}
