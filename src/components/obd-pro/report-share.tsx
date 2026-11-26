import { Button } from "@/components/ui/button";
import { Mail, MessageCircle, Download, Copy, Check, FileDown } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import jsPDF from "jspdf";

interface Props {
  title: string;
  contentMd: string;
  vehicleLabel?: string;
}

/**
 * Botões compartilhar relatório por WhatsApp / Email / Copiar / Baixar TXT / Baixar PDF.
 */
export function ReportShare({ title, contentMd, vehicleLabel }: Props) {
  const [copied, setCopied] = useState(false);

  const body = `${title}${vehicleLabel ? ` — ${vehicleLabel}` : ""}\n\n${contentMd}`;
  const trimmed = body.length > 1500 ? body.slice(0, 1500) + "\n\n[…]" : body;

  const sendWhatsapp = () => {
    const text = encodeURIComponent(trimmed);
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  const sendEmail = () => {
    const subject = encodeURIComponent(title);
    const bodyEnc = encodeURIComponent(body);
    window.location.href = `mailto:?subject=${subject}&body=${bodyEnc}`;
  };

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      toast.success("Relatório copiado.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Não foi possível copiar.");
    }
  };

  const downloadTxt = () => {
    const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9-_]+/gi, "_")}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    // Header
    doc.setFillColor(3, 17, 10);
    doc.rect(0, 0, pageW, 20, "F");
    doc.setTextColor(34, 197, 94);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("VoltiCar OBD2", 12, 13);
    if (vehicleLabel) {
      doc.setTextColor(220, 220, 220);
      doc.setFontSize(9);
      doc.text(vehicleLabel, pageW - 12, 13, { align: "right" });
    }

    // Title
    doc.setTextColor(20, 20, 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text(title, 12, 30);

    // Body
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    // Limpa marcação markdown básica para texto plano legível
    const plain = contentMd
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/_(.*?)_/g, "$1")
      .replace(/^#+\s*/gm, "");
    const lines = doc.splitTextToSize(plain, pageW - 24);
    doc.text(lines, 12, 40);

    // Footer
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `Gerado em ${new Date().toLocaleString("pt-BR")} · VoltiCar OBD2`,
      pageW / 2, doc.internal.pageSize.getHeight() - 6, { align: "center" }
    );

    const blob = doc.output("blob");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9-_]+/gi, "_")}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("PDF gerado.");
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={sendWhatsapp} className="gap-1.5">
        <MessageCircle className="w-4 h-4" /> WhatsApp
      </Button>
      <Button size="sm" variant="outline" onClick={sendEmail} className="gap-1.5">
        <Mail className="w-4 h-4" /> Email
      </Button>
      <Button size="sm" variant="outline" onClick={copyAll} className="gap-1.5">
        {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />} Copiar
      </Button>
      <Button size="sm" variant="outline" onClick={downloadTxt} className="gap-1.5">
        <Download className="w-4 h-4" /> TXT
      </Button>
      <Button size="sm" variant="outline" onClick={downloadPdf} className="gap-1.5 border-emerald-500/50 text-emerald-600 hover:bg-emerald-500/10">
        <FileDown className="w-4 h-4" /> PDF
      </Button>
    </div>
  );
}

