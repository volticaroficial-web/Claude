import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle, ChevronDown, ChevronUp, ExternalLink, Wrench } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export interface RecallItem {
  id: number;
  recallNumber: string;
  manufacturer: string;
  model: string;
  yearStart: number | null;
  yearEnd: number | null;
  description: string;
  reason: string | null;
  remedy: string | null;
  affectedUnits: number | null;
  status: string;
  startDate: string | null;
  sourceUrl: string | null;
}

interface Props {
  brand: string;
  model: string;
  year?: number | null;
  className?: string;
}

export function VehicleRecallBadge({ brand, model, year, className }: Props) {
  const [expanded, setExpanded] = useState<number | null>(null);

  const { data: recalls = [], isLoading } = useQuery<RecallItem[]>({
    queryKey: ["recalls", brand, model, year],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (brand) params.set("brand", brand);
      if (model) params.set("model", model);
      if (year) params.set("year", String(year));
      const r = await fetch(`${BASE}/api/recalls?${params.toString()}`);
      if (!r.ok) return [];
      return r.json() as Promise<RecallItem[]>;
    },
    enabled: !!(brand || model),
    staleTime: 10 * 60 * 1000,
  });

  if (isLoading) return null;

  const active = recalls.filter((r) => r.status === "em_andamento");
  const closed = recalls.filter((r) => r.status !== "em_andamento");

  if (recalls.length === 0) {
    return (
      <div className={cn("flex items-center gap-2.5 bg-emerald-500/8 border border-emerald-500/20 rounded-xl px-4 py-3", className)}>
        <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
        <div>
          <p className="text-emerald-400 text-sm font-semibold leading-none mb-0.5">Sem recalls registrados</p>
          <p className="text-muted-foreground text-xs">Nenhum recall oficial da SENATRAN para este modelo/ano.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      {/* Summary header */}
      <div className={cn(
        "flex items-center gap-2.5 rounded-xl px-4 py-3 border",
        active.length > 0
          ? "bg-orange-500/8 border-orange-500/25"
          : "bg-amber-500/8 border-amber-500/20"
      )}>
        <AlertTriangle className={cn("w-4 h-4 shrink-0", active.length > 0 ? "text-orange-400" : "text-amber-400")} />
        <div className="flex-1 min-w-0">
          <p className={cn("text-sm font-semibold leading-none mb-0.5", active.length > 0 ? "text-orange-400" : "text-amber-400")}>
            {active.length > 0
              ? `${active.length} recall${active.length > 1 ? "s" : ""} em aberto`
              : `${closed.length} recall${closed.length > 1 ? "s" : ""} (encerrado${closed.length > 1 ? "s" : ""})`}
          </p>
          <p className="text-muted-foreground text-xs">
            {active.length > 0
              ? "Verifique se o seu veículo já foi atendido na concessionária."
              : "Todos os recalls foram encerrados."}
          </p>
        </div>
        <Badge className={cn(
          "text-[10px] font-bold shrink-0",
          active.length > 0
            ? "bg-orange-500/20 text-orange-300 border-orange-500/30"
            : "bg-emerald-500/15 text-emerald-400 border-emerald-500/25"
        )}>
          SENATRAN
        </Badge>
      </div>

      {/* Recall cards */}
      {recalls.map((recall) => {
        const isActive = recall.status === "em_andamento";
        const isOpen = expanded === recall.id;
        return (
          <div
            key={recall.id}
            className={cn(
              "rounded-xl border overflow-hidden transition-all",
              isActive
                ? "border-orange-500/20 bg-orange-500/5"
                : "border-border/40 bg-muted/30"
            )}
          >
            <button
              onClick={() => setExpanded(isOpen ? null : recall.id)}
              className="w-full flex items-start gap-3 text-left px-4 py-3"
            >
              <div className={cn(
                "w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5",
                isActive ? "bg-orange-500/15" : "bg-muted"
              )}>
                <Wrench className={cn("w-3.5 h-3.5", isActive ? "text-orange-400" : "text-muted-foreground")} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-foreground text-xs font-semibold">{recall.recallNumber}</span>
                  <span className={cn(
                    "text-[9px] font-bold px-1.5 py-0.5 rounded-full border",
                    isActive
                      ? "bg-orange-500/15 text-orange-400 border-orange-500/25"
                      : "bg-muted text-muted-foreground border-border/40"
                  )}>
                    {isActive ? "EM ABERTO" : "ENCERRADO"}
                  </span>
                  {recall.yearStart && (
                    <span className="text-[9px] text-muted-foreground">
                      {recall.yearStart}{recall.yearEnd && recall.yearEnd !== recall.yearStart ? `–${recall.yearEnd}` : ""}
                    </span>
                  )}
                </div>
                <p className="text-muted-foreground text-[11px] leading-relaxed line-clamp-2">
                  {recall.description}
                </p>
              </div>
              <div className="shrink-0 ml-2 mt-1">
                {isOpen
                  ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                  : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
              </div>
            </button>

            {isOpen && (
              <div className="px-4 pb-4 space-y-3 border-t border-border/30">
                {recall.reason && (
                  <div>
                    <p className="text-muted-foreground text-[10px] uppercase tracking-wide font-medium mb-1">Causa</p>
                    <p className="text-foreground/80 text-xs leading-relaxed">{recall.reason}</p>
                  </div>
                )}
                {recall.remedy && (
                  <div>
                    <p className="text-muted-foreground text-[10px] uppercase tracking-wide font-medium mb-1">Solução</p>
                    <p className="text-foreground/80 text-xs leading-relaxed">{recall.remedy}</p>
                  </div>
                )}
                {recall.affectedUnits && (
                  <p className="text-muted-foreground text-[10px]">
                    Veículos afetados: <span className="text-foreground/70 font-medium">{recall.affectedUnits.toLocaleString("pt-BR")}</span>
                  </p>
                )}
                {recall.sourceUrl && (
                  <a
                    href={recall.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-400 text-[10px] hover:text-blue-300"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Ver no portal SENATRAN
                  </a>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
