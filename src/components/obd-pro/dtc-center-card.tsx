// Central de códigos de falha — cartão único da aba Diagnóstico.
// Reúne Modo 03 (confirmados), 07 (pendentes), 0A (permanentes),
// PID 0101 (prontidão) e Modo 02 (freeze frame), com explicação por código
// e o botão de apagar (Mode 04) no topo.
//
// Regra de seriedade: nada é inventado. Código fora do catálogo aparece como
// tal; sem scanner conectado mostramos a última leitura salva, com data e
// aviso explícito de que não é ao vivo.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {

  Camera,
  ChevronDown,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  subscribeObdExtendedDiagnostics,
  subscribeObdStatus,
  refreshObdExtendedDiagnostics,
  type ObdConnState,
  type ObdExtendedDiagnostics,
  type ObdScanStep,
} from "@/lib/obd/live-session";

import { DTC_CATALOG } from "@/lib/obd/dtc-catalog";
import { generateDtcLaudo, type DtcLaudo } from "@/lib/obd-ai.functions";
import { useVinResolvedVehicle } from "@/hooks/use-vin-resolved-vehicle";
import { DtcClearButton } from "./dtc-clear-button";
import { Button } from "@/components/ui/button";

type Kind = "confirmed" | "pending" | "permanent";

type Row = {
  code: string;
  kinds: Kind[];
};

const KIND_LABEL: Record<Kind, string> = {
  confirmed: "Confirmado",
  pending: "Pendente",
  permanent: "Permanente",
};

const KIND_HINT: Record<Kind, string> = {
  confirmed: "Falha confirmada pela central — é a que acende a luz da injeção.",
  pending: "Detectada no ciclo atual; ainda não confirmada pela central.",
  permanent: "Só a própria central apaga, após ciclos de verificação OK.",
};

const STEP_LABEL: Record<ObdScanStep, string> = {
  confirmed: "Lendo falhas confirmadas (Modo 03)…",
  pending: "Lendo falhas pendentes (Modo 07)…",
  permanent: "Lendo falhas permanentes (Modo 0A)…",
  readiness: "Lendo prontidão dos autotestes…",
  freeze: "Lendo a foto do momento da falha…",
  done: "Leitura concluída.",
};

const SEVERITY_COLOR: Record<string, string> = {
  low: "#38bdf8",
  medium: "#f59e0b",
  high: "#fb7185",
  critical: "#ef4444",
};

const SEVERITY_LABEL: Record<string, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
  critical: "Crítica",
};

export function DtcCenterCard({
  vehicleId,
  garageBrand = "",
  garageModel = "",
  garageYear = null,
}: {
  vehicleId: number;
  garageBrand?: string;
  garageModel?: string;
  garageYear?: number | null;
}) {
  const [diag, setDiag] = useState<ObdExtendedDiagnostics | null>(null);
  const [status, setStatus] = useState<ObdConnState>("disconnected");
  const [reading, setReading] = useState(false);
  const [step, setStep] = useState<ObdScanStep | null>(null);
  const [savedCodes, setSavedCodes] = useState<string[]>([]);

  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [laudos, setLaudos] = useState<Record<string, DtcLaudo>>({});
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const laudoFn = useServerFn(generateDtcLaudo);
  const vehicle = useVinResolvedVehicle({ garageBrand, garageModel, garageYear });

  useEffect(() => {
    const a = subscribeObdExtendedDiagnostics(setDiag);
    const b = subscribeObdStatus(setStatus);
    return () => { a(); b(); };
  }, []);

  const connected = status === "connected";

  // Última leitura salva — usada só quando não há scanner conectado.
  useEffect(() => {
    if (!vehicleId || connected) return;
    let cancelled = false;
    void supabase
      .from("obd_sessions")
      .select("dtcs, started_at")
      .eq("user_vehicle_id", vehicleId)
      .order("started_at", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (cancelled) return;
        const row = data?.[0];
        setSavedCodes(((row?.dtcs as string[] | null) ?? []).filter(Boolean));
        setSavedAt(row?.started_at ?? null);
      });
    return () => { cancelled = true; };
  }, [vehicleId, connected]);

  const rows: Row[] = useMemo(() => {
    const map = new Map<string, Set<Kind>>();
    const add = (codes: string[] | undefined, kind: Kind) => {
      (codes ?? []).forEach((c) => {
        const code = c.trim().toUpperCase();
        if (!code) return;
        if (!map.has(code)) map.set(code, new Set());
        map.get(code)!.add(kind);
      });
    };
    if (connected) {
      add(diag?.confirmed, "confirmed");
      add(diag?.pending, "pending");
      add(diag?.permanent, "permanent");
    } else {
      add(savedCodes, "confirmed");
    }
    return [...map.entries()]
      .map(([code, kinds]) => ({ code, kinds: [...kinds] }))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [connected, diag, savedCodes]);

  const refresh = useCallback(async () => {
    setReading(true);
    setStep("confirmed");
    setLaudos({});
    setOpen(null);
    try {
      await refreshObdExtendedDiagnostics((s) => setStep(s));
    } finally {
      setReading(false);
      setStep(null);
    }
  }, []);


  const explain = async (code: string) => {
    if (laudos[code] || loadingCode) return;
    setLoadingCode(code);
    try {
      const laudo = await laudoFn({
        data: {
          vehicleId,
          dtc: code,
          vinBrand: vehicle.source === "vin" ? vehicle.brand : undefined,
          vinModel: vehicle.source === "vin" ? vehicle.model : undefined,
          vinYear: vehicle.source === "vin" ? vehicle.year : undefined,
        },
      });
      setLaudos((m) => ({ ...m, [code]: laudo }));
    } catch {
      toast.error(`Não foi possível detalhar o código ${code} agora.`);
    } finally {
      setLoadingCode(null);
    }
  };

  const toggle = (code: string) => {
    const next = open === code ? null : code;
    setOpen(next);
    if (next) void explain(next);
  };

  const readiness = connected ? diag?.readiness ?? null : null;
  const freeze = connected ? diag?.freezeFrame ?? null : null;
  const milOn = readiness?.milOn ?? null;
  const lastUpdated = connected && diag?.lastUpdated
    ? new Date(diag.lastUpdated).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : null;
  const noResponse = connected
    ? (["confirmed", "pending", "permanent"] as const).filter(
        (k) => diag?.modeStatus?.[k] === "no-response",
      )
    : [];
  const scanning = reading || Boolean(diag?.scanning);
  const hasRead = connected && Boolean(diag?.lastUpdated);
  const permanentOnly = rows.length > 0 && rows.every((r) => r.kinds.length === 1 && r.kinds[0] === "permanent");

  return (
    <div className="obd-neon-panel rounded-[24px] p-4">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.18em] font-black" style={{ color: "var(--obd-fg-muted)" }}>
            Códigos de falha
          </p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--obd-fg-muted)" }}>
            SAE J1979 — Modos 03 · 07 · 0A · 0101 · 02
            {lastUpdated ? ` · lido ${lastUpdated}` : ""}
          </p>
        </div>
        {connected && (
          <div className="shrink-0">
            <DtcClearButton onCleared={() => { setLaudos({}); setOpen(null); void refresh(); }} />
          </div>
        )}
      </div>

      {/* Botão principal de leitura */}
      {connected && (
        <div className="mb-3">
          <Button
            onClick={() => void refresh()}
            disabled={scanning}
            className="w-full h-11 text-[13px] font-black"
          >
            {scanning ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Lendo códigos de falha…
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                {hasRead ? "Ler códigos de falha novamente" : "Ler códigos de falha"}
              </>
            )}
          </Button>
          {scanning && (
            <p className="mt-1.5 text-[11px] text-center" style={{ color: "var(--obd-fg-muted)" }}>
              {STEP_LABEL[step ?? "confirmed"]}
            </p>
          )}
        </div>
      )}

      {/* Estado geral */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {connected ? (
          <>
            <Chip tone={milOn ? "rose" : milOn === false ? "emerald" : "slate"}>
              {milOn === null ? "Luz da injeção: sem resposta da central" : milOn ? "Luz da injeção ACESA" : "Luz da injeção apagada"}
            </Chip>
            {hasRead && <Chip tone="slate">{rows.length} código(s) nesta leitura</Chip>}
            {vehicle.vin && (
              <Chip tone="emerald">
                {vehicle.source === "vin"
                  ? `Veículo pelo chassi: ${[vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(" ")}`
                  : "Chassi lido, modelo não identificado"}
              </Chip>
            )}
            {!vehicle.vin && <Chip tone="slate">Dados do veículo: da garagem</Chip>}
            {noResponse.map((k) => (
              <Chip key={k} tone="amber">{KIND_LABEL[k]}: sem resposta da central</Chip>
            ))}
          </>
        ) : (
          <Chip tone="amber">
            Scanner desconectado — última leitura salva
            {savedAt ? ` em ${new Date(savedAt).toLocaleDateString("pt-BR")}` : ""}
          </Chip>
        )}
      </div>

      {/* Cabeçalho da lista */}
      <div className="rounded-xl px-3 py-2 mb-2" style={{ background: "rgba(148,163,184,.08)", border: "1px solid rgba(148,163,184,.20)" }}>
        <p className="text-[12px] font-black">
          {connected
            ? `Códigos encontrados nesta leitura${lastUpdated ? ` (${lastUpdated})` : ""}`
            : "Códigos da última leitura salva"}
        </p>
        <p className="text-[10px] mt-0.5" style={{ color: "var(--obd-fg-muted)" }}>
          Toque em um código para ver o que significa e como resolver. Etiquetas: <b>Confirmado</b> acende a luz ·{" "}
          <b>Pendente</b> ainda em avaliação · <b>Permanente</b> só a central apaga.
        </p>
      </div>

      {/* Lista de códigos */}
      {scanning ? (
        <div className="flex items-center gap-2 rounded-xl p-3" style={{ background: "rgba(148,163,184,.06)", border: "1px solid rgba(148,163,184,.20)" }}>
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--obd-fg-muted)" }} />
          <p className="text-[12px] font-bold">Consultando a central do veículo…</p>
        </div>
      ) : connected && !hasRead ? (
        <div className="rounded-xl p-3" style={{ background: "rgba(148,163,184,.06)", border: "1px solid rgba(148,163,184,.20)" }}>
          <p className="text-[12px] font-bold">Nenhuma leitura feita ainda nesta sessão.</p>
          <p className="text-[11px] mt-0.5" style={{ color: "var(--obd-fg-muted)" }}>
            Toque em “Ler códigos de falha” para consultar a central agora.
          </p>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl p-3" style={{ background: "rgba(34,197,94,.06)", border: "1px solid #22c55e40" }}>
          <ShieldCheck className="w-4 h-4" style={{ color: "#22c55e" }} />
          <p className="text-[12px] font-bold">
            {connected
              ? `Nenhum código retornado pela central nesta leitura${lastUpdated ? ` (${lastUpdated})` : ""}.`
              : "Nenhum código na última leitura salva."}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {permanentOnly && (
            <p className="text-[11px] rounded-xl p-2.5" style={{ background: "rgba(168,85,247,.08)", border: "1px solid rgba(168,85,247,.25)", color: "var(--obd-fg-muted)" }}>
              Só restam códigos permanentes: eles não são apagados pelo scanner. A própria central os remove depois
              de alguns ciclos de condução com os autotestes concluídos sem falha.
            </p>
          )}
          {rows.map((row) => (
            <DtcRow
              key={row.code}
              row={row}
              expanded={open === row.code}
              loading={loadingCode === row.code}
              laudo={laudos[row.code]}
              onToggle={() => toggle(row.code)}

              onRetry={() => void explain(row.code)}
            />
          ))}
        </div>
      )}

      {/* Prontidão + freeze frame */}
      {connected && (
        <>
          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            className="mt-3 w-full flex items-center justify-between rounded-xl px-3 py-2 text-[11px] font-bold"
            style={{ background: "rgba(148,163,184,.08)", border: "1px solid rgba(148,163,184,.20)", color: "var(--obd-fg-muted)" }}
          >
            <span>Prontidão dos autotestes e foto do momento da falha</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showDetails ? "rotate-180" : ""}`} />
          </button>
          {showDetails && (
            <div className="mt-2 space-y-2">
              <ReadinessBlock readiness={readiness} />
              <FreezeFrameBlock freeze={freeze} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function DtcRow({
  row, expanded, loading, laudo, onToggle, onRetry,
}: {
  row: Row;
  expanded: boolean;
  loading: boolean;
  laudo?: DtcLaudo;
  onToggle: () => void;
  onRetry: () => void;
}) {
  const entry = DTC_CATALOG[row.code];
  const severity = entry?.severity ?? "medium";
  const color = SEVERITY_COLOR[severity] ?? "#f59e0b";

  return (
    <div className="rounded-xl overflow-hidden" style={{ background: "rgba(239,68,68,.05)", border: `1px solid ${color}55` }}>
      <button type="button" onClick={onToggle} className="w-full text-left p-3">
        <div className="flex items-center gap-2">
          <span className="text-[14px] font-mono font-black" style={{ color }}>{row.code}</span>
          <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold" style={{ background: `${color}22`, color }}>
            {SEVERITY_LABEL[severity] ?? "Média"}
          </span>
          <ChevronDown className={`w-4 h-4 ml-auto transition-transform ${expanded ? "rotate-180" : ""}`} style={{ color: "var(--obd-fg-muted)" }} />
        </div>
        <p className="text-[12px] font-bold mt-1">
          {entry?.description ?? "Código fora do catálogo genérico SAE — provavelmente específico do fabricante."}
        </p>
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {entry?.system && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(148,163,184,.12)", color: "var(--obd-fg-muted)" }}>
              {entry.system}
            </span>
          )}
          {row.kinds.map((k) => (
            <span key={k} title={KIND_HINT[k]} className="text-[9px] px-1.5 py-0.5 rounded-full font-bold"
              style={{
                background: k === "confirmed" ? "rgba(239,68,68,.15)" : k === "pending" ? "rgba(245,158,11,.15)" : "rgba(168,85,247,.15)",
                color: k === "confirmed" ? "#fb7185" : k === "pending" ? "#fbbf24" : "#c4b5fd",
              }}
            >
              {KIND_LABEL[k]}
            </span>
          ))}
        </div>
      </button>

      {expanded && (
        <div className="px-3 pb-3 space-y-2">
          <p className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>
            {row.kinds.map((k) => KIND_HINT[k]).join(" ")}
          </p>

          {loading && (
            <p className="flex items-center gap-2 text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Montando a explicação e os passos de reparo…
            </p>
          )}

          {!loading && !laudo && (
            <Button size="sm" variant="ghost" onClick={onRetry} className="h-7 px-2 text-[11px]">
              <Sparkles className="w-3 h-3 mr-1" /> Tentar detalhar novamente
            </Button>
          )}

          {laudo && (
            <div className="space-y-2">
              <div>
                <p className="text-[12px] font-bold">{laudo.title}</p>
                <p className="text-[11px] mt-0.5" style={{ color: "var(--obd-fg-muted)" }}>{laudo.description}</p>
              </div>
              <ListBlock title="Sintomas comuns" items={laudo.symptoms} />
              <ListBlock title="Causas prováveis" items={laudo.probableCauses} />
              <ListBlock title="Como resolver" items={laudo.repairSteps} icon={<Wrench className="w-3 h-3" />} ordered />
              <ListBlock title="Peças normalmente envolvidas" items={laudo.recommendedParts} />
              <div className="flex flex-wrap gap-1.5">
                {laudo.urgency && <Chip tone="amber">Urgência: {laudo.urgency}</Chip>}
                {typeof laudo.diyFriendly === "boolean" && (
                  <Chip tone="slate">{laudo.diyFriendly ? "Dá para fazer em casa" : "Recomenda oficina"}</Chip>
                )}
                {laudo.estimatedCostBRL && (
                  <Chip tone="slate">
                    Custo estimado: {formatBRL(laudo.estimatedCostBRL.min)} a {formatBRL(laudo.estimatedCostBRL.max)}
                  </Chip>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
}

function ListBlock({
  title, items, icon, ordered,
}: { title: string; items?: string[]; icon?: React.ReactNode; ordered?: boolean }) {
  if (!items?.length) return null;
  return (
    <div>
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] font-black" style={{ color: "var(--obd-fg-muted)" }}>
        {icon}{title}
      </p>
      <ul className="mt-1 space-y-0.5">
        {items.map((it, i) => (
          <li key={`${title}-${i}`} className="text-[11px] flex gap-1.5">
            <span style={{ color: "var(--obd-fg-muted)" }}>{ordered ? `${i + 1}.` : "•"}</span>
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReadinessBlock({ readiness }: { readiness: ObdExtendedDiagnostics["readiness"] }) {
  return (
    <div className="rounded-xl p-3" style={{ background: "rgba(148,163,184,.06)", border: "1px solid rgba(148,163,184,.20)" }}>
      <div className="flex items-center gap-2 mb-1.5">
        <ClipboardCheck className="w-4 h-4" style={{ color: "var(--obd-fg-muted)" }} />
        <p className="text-[12px] font-bold">Monitores de prontidão (PID 0101)</p>
      </div>
      {!readiness ? (
        <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>A central não respondeu ao PID 0101.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5 mb-2">
            <Chip tone="slate">Falhas confirmadas: {readiness.dtcCount}</Chip>
            <Chip tone="slate">{readiness.compressionIgnition ? "Diesel (CI)" : "Otto (SI)"}</Chip>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {readiness.monitors.map((m) => (
              <li key={m.key} className="flex items-center gap-2 text-[11px]">
                <span className="w-2 h-2 rounded-full" style={{ background: !m.supported ? "#475569" : m.complete ? "#22c55e" : "#f59e0b" }} />
                <span className="flex-1">{m.label}</span>
                <span className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>
                  {!m.supported ? "n/d" : m.complete ? "ok" : "incompleto"}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function FreezeFrameBlock({ freeze }: { freeze: ObdExtendedDiagnostics["freezeFrame"] }) {
  return (
    <div className="rounded-xl p-3" style={{ background: "rgba(56,189,248,.06)", border: "1px solid rgba(56,189,248,.22)" }}>
      <div className="flex items-center gap-2 mb-1.5" style={{ color: "#7dd3fc" }}>
        <Camera className="w-4 h-4" />
        <p className="text-[12px] font-bold">Foto do momento da falha (Modo 02)</p>
      </div>
      {!freeze ? (
        <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>Nenhum freeze frame armazenado na central.</p>
      ) : (
        <>
          <p className="text-[11px] mb-2">
            <span style={{ color: "var(--obd-fg-muted)" }}>Código que disparou: </span>
            <span className="font-mono font-bold" style={{ color: "#7dd3fc" }}>{freeze.triggerDtc}</span>
            {freeze.triggerDtc && DTC_CATALOG[freeze.triggerDtc] && (
              <span> · {DTC_CATALOG[freeze.triggerDtc].description}</span>
            )}
          </p>
          {freeze.entries.length === 0 ? (
            <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>A central não devolveu sensores para este frame.</p>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {freeze.entries.map((e) => (
                <li key={e.pid} className="rounded-lg px-2 py-1.5" style={{ background: "rgba(15,23,42,.5)", border: "1px solid rgba(148,163,184,.20)" }}>
                  <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--obd-fg-muted)" }}>{e.label}</p>
                  <p className="text-[12px] font-bold">
                    {e.value != null ? e.value.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : "—"}
                    <span className="text-[10px] ml-0.5" style={{ color: "var(--obd-fg-muted)" }}>{e.unit}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Chip({ tone, children }: { tone: "rose" | "emerald" | "slate" | "amber"; children: React.ReactNode }) {
  const p =
    tone === "rose" ? { bg: "rgba(244,63,94,.15)", bd: "rgba(244,63,94,.40)", fg: "#fb7185" } :
    tone === "emerald" ? { bg: "rgba(34,197,94,.15)", bd: "rgba(34,197,94,.40)", fg: "#4ade80" } :
    tone === "amber" ? { bg: "rgba(245,158,11,.15)", bd: "rgba(245,158,11,.40)", fg: "#fbbf24" } :
    { bg: "rgba(148,163,184,.10)", bd: "rgba(148,163,184,.30)", fg: "#cbd5e1" };
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
      style={{ background: p.bg, borderColor: p.bd, color: p.fg }}>
      {children}
    </span>
  );
}

