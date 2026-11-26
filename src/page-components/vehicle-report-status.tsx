import { useEffect, useState, useCallback } from "react";
import { useRoute, useLocation } from "wouter";
import { Shield, FileText, CheckCircle, Loader2, AlertTriangle, Download, Mail, ArrowLeft, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type ReportStatus = "pending_payment" | "paid" | "processing" | "ready" | "error";

interface Report {
  id: number;
  plate: string;
  planType: string;
  status: ReportStatus;
  email: string;
  protocolo: string | null;
  createdAt: string;
}

const PLAN_LABELS: Record<string, string> = {
  bronze:   "Consulta Bronze",
  prata:    "Consulta Prata",
  ouro:     "Consulta Ouro",
  diamante: "Consulta Diamante",
};

function StatusDisplay({ status, planType }: { status: ReportStatus; planType: string }) {
  if (status === "pending_payment") {
    return (
      <div className="text-center py-8">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/20 flex items-center justify-center mx-auto mb-4">
          <Clock className="w-8 h-8 text-amber-400" />
        </div>
        <h2 className="text-foreground text-xl font-bold mb-2">Aguardando pagamento</h2>
        <p className="text-muted-foreground text-sm max-w-xs mx-auto">
          Complete o pagamento no Mercado Pago para gerar seu relatório.
        </p>
      </div>
    );
  }

  if (status === "paid" || status === "processing") {
    return (
      <div className="text-center py-8">
        <div className="relative w-16 h-16 mx-auto mb-4">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/15 border border-blue-500/20 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
          </div>
          <div className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center">
            <CheckCircle className="w-3 h-3 text-white" />
          </div>
        </div>
        <h2 className="text-foreground text-xl font-bold mb-2">
          {status === "paid" ? "Pagamento confirmado!" : "Gerando relatório..."}
        </h2>
        <p className="text-muted-foreground text-sm max-w-xs mx-auto">
          {status === "paid"
            ? "Estamos consultando as bases de dados. Isso leva alguns segundos."
            : `Consultando bases oficiais para o ${PLAN_LABELS[planType] ?? planType}. Em até 5 minutos.`}
        </p>
        <div className="mt-4 flex justify-center gap-1">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-2 h-2 rounded-full bg-blue-500/60 animate-pulse"
              style={{ animationDelay: `${i * 0.2}s` }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="text-center py-8">
        <div className="w-16 h-16 rounded-2xl bg-red-500/15 border border-red-500/20 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-8 h-8 text-red-400" />
        </div>
        <h2 className="text-foreground text-xl font-bold mb-2">Erro ao gerar relatório</h2>
        <p className="text-muted-foreground text-sm max-w-xs mx-auto">
          Ocorreu um problema ao gerar o relatório. Entre em contato com o suporte informando o número do pedido.
        </p>
      </div>
    );
  }

  return null;
}

export default function VehicleReportStatus() {
  const [, params] = useRoute("/relatorio/:id");
  const [, navigate] = useLocation();
  const reportId = params?.id ? Number(params.id) : null;

  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [pdfLoading, setPdfLoading] = useState(false);

  const searchParams = new URLSearchParams(window.location.search);
  const paymentResult = searchParams.get("payment");

  const fetchReport = useCallback(async () => {
    if (!reportId) return;
    try {
      const res = await fetch(`${BASE}/api/reports/${reportId}`);
      if (res.ok) {
        const data = await res.json() as Report;
        setReport(data);
        return data.status;
      }
    } catch { /* silent */ }
    return null;
  }, [reportId]);

  useEffect(() => {
    if (!reportId) return;
    setLoading(true);
    fetchReport().finally(() => setLoading(false));
  }, [reportId, fetchReport]);

  // Poll every 4 seconds when processing
  useEffect(() => {
    if (!report || report.status === "ready" || report.status === "error" || report.status === "pending_payment") return;

    const interval = setInterval(async () => {
      const status = await fetchReport();
      if (status === "ready" || status === "error") clearInterval(interval);
    }, 4000);

    return () => clearInterval(interval);
  }, [report?.status, fetchReport]);

  async function handleDownload() {
    if (!reportId) return;
    setPdfLoading(true);
    try {
      const res = await fetch(`${BASE}/api/reports/${reportId}/pdf`);
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        alert(data.error ?? "Erro ao baixar PDF.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `volticar-relatorio-${report?.plate ?? reportId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("Erro ao baixar PDF. Tente novamente.");
    } finally {
      setPdfLoading(false);
    }
  }

  if (!reportId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Relatório não encontrado.</p>
      </div>
    );
  }

  const planLabel = report ? (PLAN_LABELS[report.planType] ?? report.planType) : "";
  const isComplete = report?.planType === "diamante";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-sm mx-auto px-4 py-8">
        {/* Back */}
        <button
          onClick={() => navigate("/garagem")}
          className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground text-sm mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Minha Garagem
        </button>

        {/* Logo */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-0.5 mb-1">
            <span className="text-emerald-400 font-bold text-xl">Volti</span>
            <span className="text-foreground font-bold text-xl">Car</span>
          </div>
          <p className="text-muted-foreground text-xs">Relatório Histórico Veicular</p>
        </div>

        {loading ? (
          <div className="text-center py-16">
            <Loader2 className="w-8 h-8 text-muted-foreground animate-spin mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">Carregando...</p>
          </div>
        ) : !report ? (
          <div className="text-center py-16">
            <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto mb-3" />
            <p className="text-foreground font-semibold mb-1">Relatório não encontrado</p>
            <p className="text-muted-foreground text-sm">Verifique o link ou entre em contato com o suporte.</p>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {/* Card */}
            <div className="bg-muted/30 border border-border/40 rounded-2xl overflow-hidden">
              {/* Header */}
              <div className="px-4 py-3 border-b border-border/40 flex items-center gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isComplete
                    ? "bg-emerald-500/15 border border-emerald-500/20"
                    : "bg-blue-500/15 border border-blue-500/20"
                }`}>
                  {isComplete
                    ? <FileText className="w-4 h-4 text-emerald-400" />
                    : <Shield className="w-4 h-4 text-blue-400" />}
                </div>
                <div>
                  <p className="text-foreground font-semibold text-sm">{planLabel}</p>
                  <p className="text-muted-foreground text-xs font-mono">{report.plate}</p>
                </div>
                <div className="ml-auto">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    report.status === "ready"
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
                      : report.status === "error"
                      ? "bg-red-500/15 text-red-400 border border-red-500/20"
                      : "bg-blue-500/15 text-blue-400 border border-blue-500/20"
                  }`}>
                    {report.status === "ready" ? "Pronto" :
                     report.status === "error" ? "Erro" :
                     report.status === "processing" || report.status === "paid" ? "Processando" :
                     "Aguardando"}
                  </span>
                </div>
              </div>

              {/* Status display */}
              {report.status !== "ready" && (
                <div className="px-4">
                  <StatusDisplay status={report.status} planType={report.planType} />
                </div>
              )}

              {/* Ready state */}
              {report.status === "ready" && (
                <div className="p-4 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/20 flex items-center justify-center mx-auto mb-3">
                    <CheckCircle className="w-8 h-8 text-emerald-400" />
                  </div>
                  <h2 className="text-foreground text-lg font-bold mb-1">Relatório pronto!</h2>
                  <p className="text-muted-foreground text-sm mb-4">
                    Baixe o PDF abaixo ou verifique seu e-mail.
                  </p>

                  <Button
                    onClick={handleDownload}
                    disabled={pdfLoading}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold mb-3"
                  >
                    {pdfLoading ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Baixando...</>
                    ) : (
                      <><Download className="w-4 h-4 mr-2" />Baixar PDF</>
                    )}
                  </Button>

                  <div className="flex items-center justify-center gap-1.5 text-muted-foreground text-xs">
                    <Mail className="w-3.5 h-3.5" />
                    <span>PDF também enviado para <strong className="text-foreground">{report.email}</strong></span>
                  </div>
                </div>
              )}
            </div>

            {/* Report summary (number) */}
            <p className="text-muted-foreground text-[10px] text-center">
              Pedido #{report.id} · {new Date(report.createdAt).toLocaleDateString("pt-BR")}
            </p>

            {/* Payment success banner */}
            {paymentResult === "success" && report.status !== "ready" && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-emerald-400 text-xs">
                  Pagamento confirmado! Estamos gerando seu relatório. Você receberá um e-mail quando estiver pronto.
                </p>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
