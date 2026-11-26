import { useState } from "react";
import { Car, CheckCircle, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { compactVehicleList } from "@/lib/trip-planner/selection";

type VehicleOption = { id: string; name: string; rangeKm: number | null };

export function VehiclePicker({ options, value, onChange }: {
  options: VehicleOption[]; value: string; onChange: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const compact = compactVehicleList(options.length);
  const selected = options.find((v) => v.id === value) ?? options[0];
  const visible = compact && !expanded ? (selected ? [selected] : []) : options;
  return (
    <div className="space-y-1.5">
      <div className="grid gap-1.5" role="radiogroup" aria-label="Veículo da garagem">
        {visible.map((v) => (
          <Button key={v.id} variant="outline" type="button" role="radio" aria-checked={v.id === value}
            data-vaul-no-drag onClick={() => { if (compact && v.id === value && !expanded) { setExpanded(true); return; } onChange(v.id); setExpanded(false); }}
            className={`min-h-11 w-full justify-start whitespace-normal text-left ${v.id === value ? "border-primary bg-primary/10" : "bg-background"}`}>
            <Car className="shrink-0 text-primary" />
            <span className="min-w-0 flex-1 break-words">{v.name}</span>
            {v.rangeKm ? <span className="shrink-0 text-xs text-muted-foreground">{v.rangeKm} km</span> : null}
            {v.id === value && !compact && <CheckCircle className="shrink-0 text-primary" />}
            {compact && v.id === value && (
              <span role="button" tabIndex={0} aria-expanded={expanded}
                aria-label={expanded ? "Fechar lista de veículos" : "Ver outros veículos da garagem"}
                onClick={(e) => { e.stopPropagation(); setExpanded((o) => !o); }}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setExpanded((o) => !o); } }}
                className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-md text-primary">
                {expanded ? <ChevronUp /> : <ChevronDown />}
              </span>
            )}
          </Button>
        ))}
      </div>
    </div>
  );
}