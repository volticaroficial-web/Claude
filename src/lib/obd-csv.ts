// Exportação CSV de sessões OBD2.
// Sem mock: serializa as amostras reais (obd_samples) tal como vieram do banco.

export type ObdSampleRow = {
  ts: string;
  pid: string;
  value_num: number | null;
  value_text?: string | null;
  unit?: string | null;
};

const CSV_HEADER = ["timestamp_iso", "epoch_ms", "pid", "value_num", "value_text", "unit"];

function csvEscape(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (/[",\n;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildSessionCsv(samples: ObdSampleRow[]): string {
  const lines = [CSV_HEADER.join(",")];
  for (const s of samples) {
    const epoch = new Date(s.ts).getTime();
    lines.push([
      csvEscape(s.ts),
      csvEscape(epoch),
      csvEscape(s.pid),
      csvEscape(s.value_num),
      csvEscape(s.value_text ?? ""),
      csvEscape(s.unit ?? ""),
    ].join(","));
  }
  return lines.join("\n") + "\n";
}

export function downloadCsv(csv: string, filename: string) {
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
