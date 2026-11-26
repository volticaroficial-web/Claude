import { Activity, AlertTriangle, Car, Gauge, Wrench, Calendar, FileText } from "lucide-react";

export type ObdReportPayload = {
  kind: "obd_full_report";
  generated_at: string;
  vehicle: {
    brand?: string | null;
    model?: string | null;
    year?: number | null;
    color?: string | null;
    nickname?: string | null;
    current_km?: number | null;
    plate?: string | null;
  };
  manual_data: {
    purchase_year?: number | null;
    service_records?: Array<{ title: string; date?: string; km?: number | null }>;
    expenses_count?: number;
  };
  obd_data: {
    vin?: string | null;
    protocol?: string | null;
    health_score?: number | null;
    dtcs?: string[];
    last_session_at?: string | null;
    readings?: Record<string, { value?: number | string; unit?: string; label?: string }>;
  };
};

function fmtDate(s?: string | null) {
  if (!s) return "—";
  try { return new Date(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }); }
  catch { return s; }
}

export function ObdReportCard({ report, compact = false }: { report: ObdReportPayload; compact?: boolean }) {
  const v = report.vehicle;
  const o = report.obd_data;
  const m = report.manual_data;
  const score = o.health_score ?? null;
  const scoreColor = score == null ? "#71717a" : score >= 80 ? "#22c55e" : score >= 60 ? "#f59e0b" : "#ef4444";

  return (
    <div className="rounded-2xl border bg-white text-zinc-900 overflow-hidden shadow-sm" style={{ borderColor: "#22c55e40" }}>
      {/* Header */}
      <div className="px-4 py-3 flex items-center gap-3" style={{ background: "linear-gradient(135deg,#064e3b,#052e16)", color: "white" }}>
        <div className="w-10 h-10 rounded-xl bg-emerald-500 text-emerald-950 flex items-center justify-center shrink-0">
          <FileText className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black tracking-[0.18em] text-emerald-300">VOLTICAR OBD2 — RELATÓRIO COMPLETO</p>
          <p className="text-sm font-bold truncate">
            {v.nickname || `${v.brand ?? ""} ${v.model ?? ""}`.trim() || "Veículo"} {v.year ? `· ${v.year}` : ""}
          </p>
        </div>
        {score != null && (
          <div className="text-right">
            <div className="text-2xl font-black leading-none" style={{ color: scoreColor }}>{score}</div>
            <div className="text-[9px] text-emerald-200 font-bold">/100 SAÚDE</div>
          </div>
        )}
      </div>

      {/* Vehicle info */}
      <div className="grid grid-cols-2 gap-2 px-4 py-3 text-xs">
        <Info icon={Car} label="Marca/Modelo" value={`${v.brand ?? "—"} ${v.model ?? ""}`.trim()} />
        <Info icon={Calendar} label="Ano" value={v.year != null ? String(v.year) : "—"} />
        <Info icon={Gauge} label="KM atual" value={v.current_km != null ? `${v.current_km.toLocaleString("pt-BR")} km` : "—"} />
        <Info label="Cor" value={v.color ?? "—"} />
        {v.plate && <Info label="Placa" value={v.plate} />}
        {o.vin && <Info label="VIN" value={o.vin} />}
      </div>

      {/* DTCs */}
      <div className="px-4 py-3 border-t border-zinc-100">
        <p className="text-[10px] font-black tracking-wider text-zinc-500 mb-2 flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" /> CÓDIGOS DE FALHA (DTC)
        </p>
        {o.dtcs && o.dtcs.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {o.dtcs.map((c) => (
              <span key={c} className="px-2 py-0.5 rounded-md text-[11px] font-black bg-red-50 text-red-700 border border-red-200">{c}</span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-emerald-600 font-bold">✓ Nenhum código ativo</p>
        )}
      </div>

      {/* Readings */}
      {o.readings && Object.keys(o.readings).length > 0 && !compact && (
        <div className="px-4 py-3 border-t border-zinc-100">
          <p className="text-[10px] font-black tracking-wider text-zinc-500 mb-2 flex items-center gap-1">
            <Activity className="w-3 h-3" /> LEITURAS DA ÚLTIMA SESSÃO
          </p>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {Object.entries(o.readings).slice(0, 8).map(([pid, r]) => (
              <div key={pid} className="flex justify-between bg-zinc-50 rounded-md px-2 py-1">
                <span className="text-zinc-500">{r.label ?? pid}</span>
                <span className="font-bold text-zinc-900">{r.value ?? "—"}{r.unit ?? ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manual data */}
      {m.service_records && m.service_records.length > 0 && !compact && (
        <div className="px-4 py-3 border-t border-zinc-100">
          <p className="text-[10px] font-black tracking-wider text-zinc-500 mb-2 flex items-center gap-1">
            <Wrench className="w-3 h-3" /> MANUTENÇÕES RECENTES
          </p>
          <div className="space-y-1">
            {m.service_records.slice(0, 5).map((s, i) => (
              <div key={i} className="text-xs flex justify-between">
                <span className="text-zinc-700 truncate flex-1">{s.title}</span>
                <span className="text-zinc-500 ml-2 shrink-0">{fmtDate(s.date)}{s.km != null ? ` · ${s.km.toLocaleString("pt-BR")} km` : ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="px-4 py-2 bg-zinc-50 text-[10px] text-zinc-400 border-t border-zinc-100">
        Gerado em {fmtDate(report.generated_at)} · Última sessão OBD: {fmtDate(o.last_session_at)}
      </div>
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon?: typeof Car; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {Icon && <Icon className="w-3 h-3 text-zinc-400 shrink-0" />}
      <div className="min-w-0">
        <div className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">{label}</div>
        <div className="font-bold text-zinc-900 truncate text-xs">{value}</div>
      </div>
    </div>
  );
}
