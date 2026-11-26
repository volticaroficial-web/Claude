// Geração de PDF do relatório de rastreamento de QR Code.
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Scan = {
  id: number;
  campaign_id: number | null;
  session_id: string;
  kind: string | null;
  device_type: string | null;
  os: string | null;
  browser: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  landed_path: string | null;
  created_at: string;
};

type Conv = {
  id: number;
  campaign_id: number | null;
  kind: string;
  ref_id: string | null;
  created_at: string;
};

type Campaign = {
  id: number;
  name: string;
  location: string | null;
  starts_at: string;
  ends_at: string;
};

const BRAND = { green: [34, 197, 94] as [number, number, number], dark: [3, 17, 10] as [number, number, number] };

function periodLabel(p: string) {
  return p === "24h" ? "Últimas 24 horas" : p === "7d" ? "Últimos 7 dias" : p === "30d" ? "Últimos 30 dias" : "Todo o período";
}

function topMap(items: string[], n = 10) {
  const m = new Map<string, number>();
  for (const k of items) m.set(k, (m.get(k) ?? 0) + 1);
  return Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, n);
}

export function generateQrTrackingPdf(opts: {
  scans: Scan[];
  conversions: Conv[];
  campaigns: Campaign[];
  period: string;
}): Blob {
  const { scans, conversions, campaigns, period } = opts;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  // Header
  doc.setFillColor(...BRAND.dark);
  doc.rect(0, 0, pageW, 22, "F");
  doc.setTextColor(...BRAND.green);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("VoltiCar · Relatório de QR Code", 12, 14);
  doc.setTextColor(220, 220, 220);
  doc.setFontSize(9);
  doc.text(periodLabel(period), pageW - 12, 14, { align: "right" });

  let y = 30;
  doc.setTextColor(20, 20, 20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Resumo de rastreamento", 12, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(80, 80, 80);
  doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, 12, y);
  y += 6;

  // Métricas
  const total = scans.length;
  const firstScans = scans.filter((s) => (s.kind ?? "scan") === "scan").length;
  const pageviews = scans.filter((s) => s.kind === "pageview").length;
  const unique = new Set(scans.map((s) => s.session_id)).size;
  const mobile = scans.filter((s) => s.device_type === "mobile").length;
  const convs = conversions.length;

  autoTable(doc, {
    startY: y,
    head: [["Métrica", "Valor"]],
    body: [
      ["Acessos totais", String(total)],
      ["Scans únicos (1º acesso)", String(firstScans)],
      ["Revisitas (mesma sessão)", String(pageviews)],
      ["Sessões únicas", String(unique)],
      ["Acessos em mobile", String(mobile)],
      ["Conversões", String(convs)],
    ],
    styles: { fontSize: 10 },
    headStyles: { fillColor: BRAND.green, textColor: 255 },
    margin: { left: 12, right: 12 },
  });

  // Campanhas
  const campRows = campaigns.map((c) => {
    const cs = scans.filter((s) => s.campaign_id === c.id);
    const cf = cs.filter((s) => (s.kind ?? "scan") === "scan").length;
    const cc = conversions.filter((x) => x.campaign_id === c.id).length;
    return [
      c.name,
      c.location ?? "—",
      `${new Date(c.starts_at).toLocaleDateString("pt-BR")} → ${new Date(c.ends_at).toLocaleDateString("pt-BR")}`,
      String(cf),
      String(cs.length),
      String(cc),
    ];
  });
  if (campRows.length) {
    autoTable(doc, {
      head: [["Campanha", "Local", "Período", "Únicos", "Acessos", "Conv."]],
      body: campRows,
      styles: { fontSize: 9 },
      headStyles: { fillColor: BRAND.green, textColor: 255 },
      margin: { left: 12, right: 12 },
    });
  }

  // Tops
  autoTable(doc, {
    head: [["Páginas mais acessadas", "Acessos"]],
    body: topMap(scans.map((s) => s.landed_path || "/")).map(([k, v]) => [k, String(v)]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: BRAND.green, textColor: 255 },
    margin: { left: 12, right: 12 },
  });

  autoTable(doc, {
    head: [["Cidade", "Acessos"]],
    body: topMap(scans.map((s) => [s.city, s.region].filter(Boolean).join(", ") || s.country || "—")).map(([k, v]) => [k, String(v)]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: BRAND.green, textColor: 255 },
    margin: { left: 12, right: 12 },
  });

  autoTable(doc, {
    head: [["Dispositivo", "SO", "Navegador"]],
    body: (() => {
      const dev = topMap(scans.map((s) => s.device_type || "—"), 5);
      const os = topMap(scans.map((s) => s.os || "—"), 5);
      const br = topMap(scans.map((s) => s.browser || "—"), 5);
      const n = Math.max(dev.length, os.length, br.length);
      return Array.from({ length: n }, (_, i) => [
        dev[i] ? `${dev[i][0]} (${dev[i][1]})` : "",
        os[i] ? `${os[i][0]} (${os[i][1]})` : "",
        br[i] ? `${br[i][0]} (${br[i][1]})` : "",
      ]);
    })(),
    styles: { fontSize: 9 },
    headStyles: { fillColor: BRAND.green, textColor: 255 },
    margin: { left: 12, right: 12 },
  });

  // Lista de acessos (últimos 100)
  doc.addPage();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(20, 20, 20);
  doc.text("Acessos detalhados (mais recentes)", 12, 18);
  autoTable(doc, {
    startY: 22,
    head: [["Quando", "Tipo", "Dispositivo", "SO", "Local", "Path"]],
    body: scans.slice(0, 100).map((s) => [
      new Date(s.created_at).toLocaleString("pt-BR"),
      (s.kind ?? "scan") === "scan" ? "1º scan" : "revisita",
      s.device_type ?? "—",
      s.os ?? "—",
      [s.city, s.region].filter(Boolean).join(", ") || s.country || "—",
      s.landed_path ?? "/",
    ]),
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: BRAND.green, textColor: 255 },
    margin: { left: 10, right: 10 },
  });

  // Conversões
  if (conversions.length) {
    autoTable(doc, {
      head: [["Quando", "Tipo de conversão", "Ref"]],
      body: conversions.slice(0, 100).map((c) => [
        new Date(c.created_at).toLocaleString("pt-BR"),
        c.kind,
        c.ref_id ?? "—",
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: BRAND.green, textColor: 255 },
      margin: { left: 12, right: 12 },
    });
  }

  // Footer
  const total2 = doc.getNumberOfPages();
  for (let i = 1; i <= total2; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `VoltiCar · QR Tracking · ${new Date().toLocaleString("pt-BR")} · ${i}/${total2}`,
      pageW / 2, doc.internal.pageSize.getHeight() - 6, { align: "center" },
    );
  }

  return doc.output("blob");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
