// PDF do laudo pré-compra. Layout sóbrio, sem cores brilhantes,
// para servir como documento real entre vendedor e comprador.
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { LaudoResult, LaudoStatus } from "@/lib/obd/pre-purchase.functions";

const STATUS_LABEL: Record<LaudoStatus, string> = {
  ok: "Verificado",
  warn: "Atenção",
  fail: "Crítico",
  unknown: "Sem dado",
};

const STATUS_COLOR: Record<LaudoStatus, [number, number, number]> = {
  ok: [34, 139, 80],
  warn: [205, 145, 30],
  fail: [200, 50, 50],
  unknown: [120, 130, 140],
};

export function buildPrePurchasePdf(laudo: LaudoResult, signedHash: string | null): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();

  // Header
  doc.setFillColor(3, 17, 10);
  doc.rect(0, 0, W, 26, "F");
  doc.setTextColor(34, 197, 94);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("VoltiCar — Laudo pré-compra", 14, 13);
  doc.setTextColor(220, 220, 220);
  doc.setFontSize(9);
  doc.text(`Emitido em ${new Date(laudo.generatedAt).toLocaleString("pt-BR")}`, 14, 20);

  // Veículo
  doc.setTextColor(20, 20, 20);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Veículo analisado", 14, 36);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const vehicleLines = [
    `Modelo: ${laudo.vehicle.label}`,
    `Placa: ${laudo.vehicle.plate ?? "—"}`,
    `Ano: ${laudo.vehicle.year ?? "—"}`,
    `KM: ${laudo.vehicle.km != null ? laudo.vehicle.km.toLocaleString("pt-BR") : "—"}`,
    `VIN: ${laudo.vehicle.vin ?? "—"}`,
    `Sessões OBD analisadas: ${laudo.sessions}`,
  ];
  vehicleLines.forEach((l, i) => doc.text(l, 14, 43 + i * 5));

  // Score
  const scoreColor = laudo.score >= 85 ? [34, 139, 80] : laudo.score >= 70 ? [40, 140, 180] : laudo.score >= 50 ? [205, 145, 30] : [200, 50, 50];
  doc.setFillColor(245, 245, 247);
  doc.roundedRect(W - 70, 32, 56, 32, 3, 3, "F");
  doc.setFontSize(8);
  doc.setTextColor(110, 110, 110);
  doc.text("SCORE GLOBAL", W - 42, 38, { align: "center" });
  doc.setFontSize(28);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...(scoreColor as [number, number, number]));
  doc.text(String(laudo.score), W - 42, 52, { align: "center" });
  doc.setFontSize(9);
  doc.text(laudo.scoreLabel, W - 42, 60, { align: "center" });

  // Tabela de itens
  autoTable(doc, {
    startY: 78,
    head: [["Categoria", "Verificação", "Status", "Detalhe"]],
    body: laudo.items.map((it) => [it.group, it.label, STATUS_LABEL[it.status], it.detail]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [3, 17, 10], textColor: [255, 255, 255] },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 2) {
        const item = laudo.items[data.row.index];
        if (item) {
          const c = STATUS_COLOR[item.status];
          data.cell.styles.textColor = c;
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 58 },
      2: { cellWidth: 22 },
      3: { cellWidth: "auto" },
    },
  });

  // Resumo
  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  doc.setFontSize(9);
  doc.setTextColor(20, 20, 20);
  doc.setFont("helvetica", "normal");
  const sumY = finalY + 8;
  doc.text(`Verificados: ${laudo.summary.okCount}  ·  Atenção: ${laudo.summary.warnCount}  ·  Críticos: ${laudo.summary.failCount}  ·  Sem dado: ${laudo.summary.unknownCount}`, 14, sumY);

  // Assinatura digital
  if (signedHash) {
    doc.setFillColor(240, 248, 244);
    doc.roundedRect(14, sumY + 6, W - 28, 22, 2, 2, "F");
    doc.setFontSize(9);
    doc.setTextColor(34, 139, 80);
    doc.setFont("helvetica", "bold");
    doc.text("Laudo selado no passaporte do veículo", 18, sumY + 13);
    doc.setFont("courier", "normal");
    doc.setFontSize(7);
    doc.setTextColor(60, 60, 60);
    doc.text(`SHA-256: ${signedHash}`, 18, sumY + 19);
    doc.setFontSize(7);
    doc.setFont("helvetica", "italic");
    doc.text("Validável no passaporte público do veículo na VoltiCar.", 18, sumY + 25);
  }

  // Rodapé
  doc.setFontSize(7);
  doc.setTextColor(140, 140, 140);
  doc.setFont("helvetica", "italic");
  const footY = doc.internal.pageSize.getHeight() - 8;
  doc.text(
    "Laudo gerado a partir de leituras OBD2 reais. Não substitui inspeção mecânica presencial.",
    14, footY,
  );

  return doc;
}
