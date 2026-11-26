// Página "Laudo pré-compra" — checa o veículo com base em dados REAIS já gravados,
// permite assinar no passaporte (hash encadeado) e gera PDF.

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, CheckCircle2, AlertTriangle, XCircle, HelpCircle, FileText, Shield, Loader2, Download } from "lucide-react";
import { generatePrePurchaseLaudo, type LaudoResult, type LaudoStatus } from "@/lib/obd/pre-purchase.functions";
import { addPassportEvent } from "@/lib/obd-intelligence.functions";
import { buildPrePurchasePdf } from "@/lib/obd-pre-purchase-pdf";
import { toast } from "@/hooks/use-toast";

const STATUS_META: Record<LaudoStatus, { color: string; bg: string; icon: typeof CheckCircle2; label: string }> = {
  ok:      { color: "#22c55e", bg: "rgba(34,197,94,.12)",  icon: CheckCircle2, label: "Verificado" },
  warn:    { color: "#f59e0b", bg: "rgba(245,158,11,.12)", icon: AlertTriangle, label: "Atenção" },
  fail:    { color: "#ef4444", bg: "rgba(239,68,68,.12)",  icon: XCircle, label: "Crítico" },
  unknown: { color: "#94a3b8", bg: "rgba(148,163,184,.1)", icon: HelpCircle, label: "Sem dado" },
};

export default function PrePurchasePage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const vehicleId = Number(id);
  const navigate = useNavigate();
  const fetchLaudo = useServerFn(generatePrePurchaseLaudo);
  const addEvent = useServerFn(addPassportEvent);
  const [laudo, setLaudo] = useState<LaudoResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const [signed, setSigned] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchLaudo({ data: { vehicleId } })
      .then(setLaudo)
      .catch((e) => toast({ title: "Erro ao gerar laudo", description: (e as Error).message, variant: "destructive" }))
      .finally(() => setLoading(false));
  }, [vehicleId, fetchLaudo]);

  async function handleSign() {
    if (!laudo) return;
    setSigning(true);
    try {
      const ev = await addEvent({
        data: {
          vehicleId,
          event_type: "note",
          title: `Laudo pré-compra — Score ${laudo.score}/100 (${laudo.scoreLabel})`,
          km: laudo.totalKm ?? undefined,
          payload: {
            score: laudo.score,
            scoreLabel: laudo.scoreLabel,
            ok: laudo.summary.okCount,
            warn: laudo.summary.warnCount,
            fail: laudo.summary.failCount,
            unknown: laudo.summary.unknownCount,
            sessions: laudo.sessions,
            generatedAt: laudo.generatedAt,
          },
        },
      });
      setSigned(ev.event_hash);
      toast({ title: "Laudo assinado no passaporte", description: `Hash ${ev.event_hash.slice(0, 12)}…` });
    } catch (e) {
      toast({ title: "Falha ao assinar", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSigning(false);
    }
  }

  function handleDownload() {
    if (!laudo) return;
    const pdf = buildPrePurchasePdf(laudo, signed);
    pdf.save(`laudo-pre-compra-${laudo.vehicle.plate ?? laudo.vehicle.id}.pdf`);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--obd-bg)", color: "var(--obd-fg)" }}>
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Gerando laudo…
        </div>
      </div>
    );
  }
  if (!laudo) return null;

  return (
    <div className="min-h-screen pb-24" style={{ background: "var(--obd-bg)", color: "var(--obd-fg)" }}>
      {/* Header */}
      <header className="sticky top-0 z-10 px-4 py-3 flex items-center gap-3 backdrop-blur-xl" style={{ background: "color-mix(in srgb, var(--obd-bg) 80%, transparent)", borderBottom: "1px solid var(--obd-border)" }}>
        <button onClick={() => navigate({ to: "/garagem/veiculo/$id/obd", params: { id: String(vehicleId) } })} className="p-2 -ml-2 rounded-full hover:opacity-70">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-bold truncate flex items-center gap-2">
            <Shield className="w-4 h-4" /> Laudo pré-compra
          </h1>
          <p className="text-[11px] truncate" style={{ color: "var(--obd-fg-muted)" }}>
            {laudo.vehicle.label}{laudo.vehicle.plate ? ` · ${laudo.vehicle.plate}` : ""}{laudo.vehicle.year ? ` · ${laudo.vehicle.year}` : ""}
          </p>
        </div>
      </header>

      <div className="px-4 py-4 space-y-4 max-w-2xl mx-auto">
        {/* Score */}
        <div className="rounded-2xl p-5 text-center" style={{ background: "var(--obd-card)", border: "1px solid var(--obd-border)" }}>
          <p className="text-[10px] uppercase tracking-widest font-black" style={{ color: "var(--obd-fg-muted)" }}>Score do veículo</p>
          <p className="text-6xl font-black tabular-nums my-2" style={{ color: scoreColor(laudo.score, laudo.scoreLabel) }}>{laudo.score}</p>
          <p className="text-sm font-bold" style={{ color: scoreColor(laudo.score, laudo.scoreLabel) }}>{laudo.scoreLabel}</p>
          <div className="grid grid-cols-4 gap-2 mt-4 text-[10px]">
            <Stat label="Ok" value={laudo.summary.okCount} color="#22c55e" />
            <Stat label="Atenção" value={laudo.summary.warnCount} color="#f59e0b" />
            <Stat label="Crítico" value={laudo.summary.failCount} color="#ef4444" />
            <Stat label="Sem dado" value={laudo.summary.unknownCount} color="#94a3b8" />
          </div>
        </div>

        {/* Aviso de cobertura */}
        {laudo.scoreLabel === "Sem dados suficientes" && (
          <div className="rounded-xl p-3 text-xs flex gap-2" style={{ background: "rgba(245,158,11,.1)", color: "#f59e0b" }}>
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              O laudo precisa de pelo menos 3 itens verificáveis. Conecte o ELM327, faça algumas leituras
              e tente novamente — assim você terá um diagnóstico estatisticamente confiável.
            </span>
          </div>
        )}

        {/* Itens */}
        <div className="space-y-2">
          {laudo.items.map((it) => {
            const m = STATUS_META[it.status];
            const Icon = m.icon;
            return (
              <div key={it.key} className="rounded-xl p-3 flex gap-3" style={{ background: "var(--obd-card)", border: "1px solid var(--obd-border)" }}>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: m.bg }}>
                  <Icon className="w-4 h-4" style={{ color: m.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold truncate">{it.label}</p>
                    <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0" style={{ color: m.color, background: m.bg }}>{m.label}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "var(--obd-fg-muted)" }}>{it.detail}</p>
                  {it.evidence && <p className="text-[10px] font-mono mt-1" style={{ color: "var(--obd-fg-muted)" }}>📎 {it.evidence}</p>}
                </div>
              </div>
            );
          })}
        </div>

        {/* Ações */}
        <div className="grid grid-cols-2 gap-2 sticky bottom-4">
          <button
            onClick={handleSign}
            disabled={signing || !!signed}
            className="rounded-xl py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            style={{ background: signed ? "rgba(34,197,94,.15)" : "var(--obd-accent)", color: signed ? "#22c55e" : "var(--obd-bg)" }}
          >
            {signing ? <Loader2 className="w-4 h-4 animate-spin" /> : signed ? <CheckCircle2 className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
            {signed ? "Assinado" : "Assinar laudo"}
          </button>
          <button
            onClick={handleDownload}
            className="rounded-xl py-3 px-4 text-sm font-bold flex items-center justify-center gap-2"
            style={{ background: "var(--obd-card)", color: "var(--obd-fg)", border: "1px solid var(--obd-border)" }}
          >
            <Download className="w-4 h-4" />
            Baixar PDF
          </button>
        </div>

        {signed && (
          <div className="rounded-xl p-3 text-[11px] flex gap-2" style={{ background: "rgba(34,197,94,.08)", color: "#22c55e" }}>
            <FileText className="w-4 h-4 shrink-0" />
            <div>
              <p className="font-bold">Laudo selado no passaporte do veículo</p>
              <p className="font-mono text-[10px] mt-1 break-all">Hash: {signed}</p>
              <p className="mt-1" style={{ color: "var(--obd-fg-muted)" }}>
                O comprador pode validar pelo link público do passaporte deste veículo.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="p-2 rounded-lg" style={{ background: "var(--obd-surface)" }}>
      <p className="text-[9px] uppercase font-bold" style={{ color: "var(--obd-fg-muted)" }}>{label}</p>
      <p className="text-lg font-black tabular-nums" style={{ color }}>{value}</p>
    </div>
  );
}

function scoreColor(score: number, label: LaudoResult["scoreLabel"]): string {
  if (label === "Sem dados suficientes") return "#94a3b8";
  if (score >= 85) return "#22c55e";
  if (score >= 70) return "#22d3ee";
  if (score >= 50) return "#f59e0b";
  return "#ef4444";
}
