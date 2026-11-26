import { BatteryCharging, Flag, MapPin, AlertTriangle } from "lucide-react";
import type { TripPlan } from "@/lib/trip-planner/plan";

export function TripTimeline({ plan, originLabel, startPct }: { plan: TripPlan; originLabel: string; startPct: number }) {
  return (
    <ol className="bg-card border border-border rounded-xl p-3 space-y-0" aria-label="Etapas da viagem">
      <li className="flex gap-3 pb-3">
        <span className="flex flex-col items-center"><MapPin className="w-4 h-4 text-primary" /><span className="w-px flex-1 bg-border mt-1" /></span>
        <div className="min-w-0 text-xs"><p className="font-semibold truncate">{originLabel}</p><p className="text-muted-foreground">Saída com {startPct}%</p></div>
      </li>
      {plan.legs.map((leg, i) => {
        const last = i === plan.legs.length - 1;
        return (
          <li key={i} className="flex gap-3 pb-3 last:pb-0">
            <span className="flex flex-col items-center">
              {last ? <Flag className="w-4 h-4 text-primary" /> : <BatteryCharging className="w-4 h-4 text-primary" />}
              {!last && <span className="w-px flex-1 bg-border mt-1" />}
            </span>
            <div className="min-w-0 flex-1 text-xs space-y-0.5">
              <p className="font-semibold break-words">{leg.toName}</p>
              <p className="text-muted-foreground">
                {Math.round(leg.distanceKm)} km · chegada {leg.arrivePct < 0 ? "sem autonomia" : `${leg.arrivePct}%`}
              </p>
              {leg.critical && (
                <p className="text-destructive flex items-center gap-1"><AlertTriangle className="w-3 h-3 shrink-0" /> Abaixo da reserva</p>
              )}
              {leg.charge && (
                <p className="text-foreground">
                  Recarga {leg.charge.fromPct}% → {leg.charge.toPct}% · +{leg.charge.addedKwh.toFixed(1)} kWh · ~{Math.round(leg.charge.minutes)} min
                  {leg.charge.estimated && <span className="ml-1 rounded bg-muted px-1 text-[10px] text-muted-foreground">Estimado</span>}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
