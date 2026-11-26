// Card "Relatório da viagem" — calculado in-memory das amostras já carregadas.
// Mostra métricas reais por PID; PID ausente → badge "sem dados", nunca zero.
import { useMemo } from "react";
import { Activity, AlertTriangle, CheckCircle2, Gauge, MinusCircle } from "lucide-react";
import { computeTripReport, formatDuration, type Metric, type SampleIn } from "@/lib/obd/trip-report";

export function TripReportCard({ samples }: { samples: SampleIn[] }) {
  const report = useMemo(() => computeTripReport(samples), [samples]);
  const score = report.drivingScore;
  const scoreColor =
    score < 0 ? "text-zinc-500"
    : score >= 85 ? "text-emerald-400"
    : score >= 65 ? "text-amber-400"
    : "text-red-400";

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-400" />
          <p className="text-[12px] font-black text-emerald-200">Relatório da viagem</p>
        </div>
        <div className="text-right">
          <p className="text-[9px] uppercase tracking-[0.14em] text-zinc-500 font-black">Score</p>
          <p className={`text-xl font-black leading-none ${scoreColor}`}>
            {score < 0 ? "—" : score}
            {score >= 0 && <span className="text-[10px] text-zinc-500 font-bold">/100</span>}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <Field label="Duração" raw={formatDuration(report.durationSec)} />
        <MetricField label="Distância" m={report.distanceKm} />
        <MetricField label="Vel. média" m={report.avgSpeed} />
        <MetricField label="Vel. máx" m={report.maxSpeed} />
        <Field label="Tempo em movimento" raw={formatDuration(report.movingTimeSec)} />
        <Field label="Tempo em marcha lenta" raw={formatDuration(report.idleTimeSec)} />

        <MetricField label="RPM médio" m={report.rpmAvg} />
        <MetricField label="RPM máx" m={report.rpmMax} />
        <MetricField label="Temp. motor máx" m={report.ectMax} />
        <MetricField label="Temp. óleo máx" m={report.oilMax} />
        <MetricField label="Ambiente médio" m={report.ambient} />
        <MetricField label="Tensão mín." m={report.voltageMin} accent={
          report.voltageMin.state === "ok" && (report.voltageMin.value ?? 0) < 11.5 ? "#ef4444" : undefined
        }/>

        <MetricField label="Combustível usado" m={report.fuelLiters} />
        <MetricField label="Consumo médio" m={report.fuelEconomyKmPerL} />
        <MetricField label="ΔSoC HV" m={report.socDelta} accent={
          report.socDelta.state === "ok" && (report.socDelta.value ?? 0) < 0 ? "#22d3ee" : "#22c55e"
        }/>
      </div>

      {/* Eventos de condução */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <EventBadge label="Acel. bruscas" value={report.hardAccelEvents} />
        <EventBadge label="Frenagens fortes" value={report.hardBrakeEvents} />
        <EventBadge label="RPM > 4000" value={report.highRpmSeconds} unit="s" />
      </div>

      {/* Nota: PIDs ausentes */}
      {report.missingPids.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl p-2 bg-amber-500/10 border border-amber-500/30">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
          <p className="text-[10px] text-amber-200 leading-snug">
            <span className="font-black">PIDs sem leitura nesta sessão:</span>{" "}
            {report.missingPids.join(", ")}. As métricas dependentes ficam marcadas como
            <span className="font-black"> sem dados</span> — nenhum valor é estimado.
          </p>
        </div>
      )}
    </div>
  );
}

function MetricField({ label, m, accent }: { label: string; m: Metric; accent?: string }) {
  if (m.state === "no-data") {
    return (
      <div className="rounded-xl p-2 bg-zinc-900/60 border border-zinc-800">
        <p className="text-[9px] uppercase tracking-[0.12em] text-zinc-500 font-black">{label}</p>
        <p className="text-[11px] text-zinc-500 flex items-center gap-1 font-bold mt-0.5">
          <MinusCircle className="w-3 h-3" /> sem dados
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-xl p-2 bg-white/5 border border-white/10">
      <p className="text-[9px] uppercase tracking-[0.12em] text-zinc-500 font-black">{label}</p>
      <p className="text-[13px] font-black mt-0.5 flex items-baseline gap-1" style={{ color: accent ?? "#fafafa" }}>
        {m.value}
        <span className="text-[10px] text-zinc-500 font-bold">{m.unit}</span>
      </p>
    </div>
  );
}

function Field({ label, raw }: { label: string; raw: string }) {
  return (
    <div className="rounded-xl p-2 bg-white/5 border border-white/10">
      <p className="text-[9px] uppercase tracking-[0.12em] text-zinc-500 font-black">{label}</p>
      <p className="text-[13px] font-black text-white mt-0.5">{raw}</p>
    </div>
  );
}

function EventBadge({ label, value, unit }: { label: string; value: number; unit?: string }) {
  const danger = value > 0;
  return (
    <div className={`rounded-xl p-2 border ${danger ? "border-amber-500/40 bg-amber-500/10" : "border-emerald-500/30 bg-emerald-500/5"}`}>
      <div className="flex items-center justify-center gap-1">
        {danger ? <Gauge className="w-3 h-3 text-amber-400" /> : <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
        <p className={`text-[13px] font-black ${danger ? "text-amber-200" : "text-emerald-200"}`}>
          {value}{unit ? <span className="text-[9px] text-zinc-500 font-bold ml-0.5">{unit}</span> : null}
        </p>
      </div>
      <p className="text-[9px] uppercase tracking-[0.1em] text-zinc-500 font-black text-center mt-0.5">{label}</p>
    </div>
  );
}
