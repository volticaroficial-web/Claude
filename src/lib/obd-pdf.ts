// Geração de PDF de relatórios OBD2 (sessão única ou comparação).
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export type SessionSummaryRow = {
  pid: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  avg: number;
  count: number;
};

export type ObdPdfSession = {
  id: number;
  started_at: string;
  ended_at: string | null;
  vin: string | null;
  protocol: string | null;
  dtcs: string[];
  summary: Record<string, { value?: number; min?: number; max?: number; avg?: number; unit?: string; label?: string; count?: number }>;
};

export type ObdPdfMeta = {
  vehicleLabel?: string;
  plate?: string;
  ownerName?: string;
};

const BRAND = { green: [34, 197, 94] as [number, number, number], dark: [3, 17, 10] as [number, number, number], gray: [113, 113, 122] as [number, number, number] };

function header(doc: jsPDF, title: string, subtitle?: string) {
  doc.setFillColor(...BRAND.dark);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 22, "F");
  doc.setTextColor(...BRAND.green);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("VoltiCar OBD2", 12, 14);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text(title, doc.internal.pageSize.getWidth() - 12, 10, { align: "right" });
  if (subtitle) {
    doc.setFontSize(8);
    doc.setTextColor(180, 180, 180);
    doc.text(subtitle, doc.internal.pageSize.getWidth() - 12, 16, { align: "right" });
  }
  doc.setTextColor(20, 20, 20);
}

function summaryRows(session: ObdPdfSession): SessionSummaryRow[] {
  return Object.entries(session.summary ?? {})
    .map(([pid, s]) => ({
      pid,
      label: s.label ?? pid,
      unit: s.unit ?? "",
      min: Number(s.min ?? s.value ?? 0),
      max: Number(s.max ?? s.value ?? 0),
      avg: Number(s.avg ?? s.value ?? 0),
      count: Number(s.count ?? 1),
    }))
    .filter((r) => Number.isFinite(r.avg))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function generateSessionPdf(session: ObdPdfSession, meta: ObdPdfMeta = {}): Blob {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const dt = new Date(session.started_at);
  header(doc, `Sessão #${session.id}`, dt.toLocaleString("pt-BR"));

  let y = 30;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Relatório de diagnóstico OBD2", 12, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(80, 80, 80);
  const lines: string[] = [];
  if (meta.vehicleLabel) lines.push(`Veículo: ${meta.vehicleLabel}`);
  if (meta.plate) lines.push(`Placa: ${meta.plate}`);
  if (meta.ownerName) lines.push(`Proprietário: ${meta.ownerName}`);
  if (session.vin) lines.push(`VIN: ${session.vin}`);
  if (session.protocol) lines.push(`Protocolo: ${session.protocol}`);
  lines.push(`Início: ${new Date(session.started_at).toLocaleString("pt-BR")}`);
  if (session.ended_at) lines.push(`Fim: ${new Date(session.ended_at).toLocaleString("pt-BR")}`);
  for (const l of lines) { doc.text(l, 12, y); y += 5; }
  y += 3;

  // DTCs
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(20, 20, 20);
  doc.text("Códigos de falha (DTC)", 12, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  if (session.dtcs.length === 0) {
    doc.setTextColor(...BRAND.green);
    doc.text("✓ Nenhum código ativo nesta sessão.", 12, y);
    y += 7;
  } else {
    doc.setTextColor(200, 60, 60);
    doc.text(session.dtcs.join("  ·  "), 12, y, { maxWidth: 186 });
    y += 5 * Math.ceil(session.dtcs.join("  ·  ").length / 80) + 4;
  }
  doc.setTextColor(20, 20, 20);

  // Tabela de leituras
  const rows = summaryRows(session);
  if (rows.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [["Parâmetro", "Mín", "Méd", "Máx", "Unid.", "Amostras"]],
      body: rows.map((r) => [r.label, fmt(r.min), fmt(r.avg), fmt(r.max), r.unit, String(r.count)]),
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: BRAND.green, textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 250, 247] },
      margin: { left: 12, right: 12 },
    });
  }

  // Footer
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...BRAND.gray);
    doc.text(
      `Gerado por VoltiCar OBD2 · ${new Date().toLocaleString("pt-BR")} · Página ${i}/${total}`,
      doc.internal.pageSize.getWidth() / 2,
      doc.internal.pageSize.getHeight() - 6,
      { align: "center" }
    );
  }

  return doc.output("blob");
}

export function generateComparisonPdf(a: ObdPdfSession, b: ObdPdfSession, meta: ObdPdfMeta = {}): Blob {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  header(doc, `Comparação #${a.id} vs #${b.id}`, meta.vehicleLabel ?? "");

  let y = 30;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Comparação de sessões OBD2", 12, y);
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`A — Sessão #${a.id} · ${new Date(a.started_at).toLocaleString("pt-BR")}`, 12, y); y += 5;
  doc.text(`B — Sessão #${b.id} · ${new Date(b.started_at).toLocaleString("pt-BR")}`, 12, y); y += 6;

  // DTCs diff
  doc.setFont("helvetica", "bold");
  doc.text("DTCs", 12, y); y += 5;
  doc.setFont("helvetica", "normal");
  const aSet = new Set(a.dtcs);
  const bSet = new Set(b.dtcs);
  const novos = [...bSet].filter((c) => !aSet.has(c));
  const resolvidos = [...aSet].filter((c) => !bSet.has(c));
  const comuns = [...bSet].filter((c) => aSet.has(c));
  doc.setTextColor(200, 60, 60);
  doc.text(`Novos em B: ${novos.length ? novos.join(", ") : "—"}`, 12, y, { maxWidth: 186 }); y += 5;
  doc.setTextColor(60, 160, 80);
  doc.text(`Resolvidos: ${resolvidos.length ? resolvidos.join(", ") : "—"}`, 12, y, { maxWidth: 186 }); y += 5;
  doc.setTextColor(80, 80, 80);
  doc.text(`Persistentes: ${comuns.length ? comuns.join(", ") : "—"}`, 12, y, { maxWidth: 186 }); y += 7;
  doc.setTextColor(20, 20, 20);

  // Comparação de leituras
  const rowsA = summaryRows(a);
  const rowsB = summaryRows(b);
  const pidsAll = Array.from(new Set([...rowsA.map((r) => r.pid), ...rowsB.map((r) => r.pid)]));
  const body = pidsAll.map((pid) => {
    const ra = rowsA.find((r) => r.pid === pid);
    const rb = rowsB.find((r) => r.pid === pid);
    const label = ra?.label ?? rb?.label ?? pid;
    const unit = ra?.unit ?? rb?.unit ?? "";
    const avgA = ra?.avg;
    const avgB = rb?.avg;
    const delta = avgA !== undefined && avgB !== undefined ? avgB - avgA : null;
    return [label, ra ? `${fmt(avgA!)} ${unit}` : "—", rb ? `${fmt(avgB!)} ${unit}` : "—", delta === null ? "—" : `${delta > 0 ? "+" : ""}${fmt(delta)}`];
  });

  autoTable(doc, {
    startY: y,
    head: [["Parâmetro", "Méd. A", "Méd. B", "Δ (B-A)"]],
    body,
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: BRAND.green, textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [245, 250, 247] },
    margin: { left: 12, right: 12 },
  });

  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...BRAND.gray);
    doc.text(
      `VoltiCar OBD2 · Comparação · ${new Date().toLocaleString("pt-BR")} · ${i}/${total}`,
      doc.internal.pageSize.getWidth() / 2,
      doc.internal.pageSize.getHeight() - 6,
      { align: "center" }
    );
  }

  return doc.output("blob");
}

export function downloadPdf(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return Math.abs(n) >= 100 ? n.toFixed(0) : n.toFixed(2);
}
