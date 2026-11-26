// Dialog para escolher qual métrica exibir num slot customizável.
import { useState } from "react";
import { Search, Star } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { METRICS_CATALOG, type MetricDef } from "@/lib/obd-metrics-catalog";
import type { Powertrain } from "@/lib/obd-powertrain";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  powertrain: Powertrain;
  currentKey?: string;
  onSelect: (key: string) => void;
  /** marca métricas já presentes no painel pessoal */
  starredKeys?: string[];
  onToggleStar?: (key: string) => void;
  title?: string;
  /** PIDs reportados pela ECU como suportados (PID Discovery). Vazio = desconhecido. */
  supportedPids?: Set<string>;
  /** true quando o discovery já rodou; permite distinguir "desconhecido" de "não suportado". */
  supportKnown?: boolean;
  /** Chaves de métricas já ativas no painel — usado para destacar visualmente e filtrar. */
  activeKeys?: string[];
}

const CAT_LABEL: Record<string, string> = {
  battery: "Bateria",
  engine: "Motor",
  consumption: "Consumo",
  thermal: "Temperatura",
  electric: "Elétrico",
  diagnostic: "Diagnóstico",
  performance: "Performance",
};

export function MetricPicker({
  open, onOpenChange, powertrain, currentKey, onSelect,
  starredKeys = [], onToggleStar, title = "Escolher mostrador",
  supportedPids, supportKnown = false, activeKeys = [],
}: Props) {
  const [q, setQ] = useState("");
  const [hideUnsupported, setHideUnsupported] = useState(false);
  const [scope, setScope] = useState<"all" | "active">("all");
  const activeSet = new Set(activeKeys);

  const classify = (m: MetricDef): "supported" | "unsupported" | "unknown" => {
    // Derivada ao vivo: depende de TODOS os PIDs requeridos.
    if (m.source === "derived" && m.derivedFrom === "live" && m.requiresPids?.length) {
      if (!supportKnown || !supportedPids) return "unknown";
      const allOk = m.requiresPids.every((p) => supportedPids.has(p.toUpperCase()));
      return allOk ? "supported" : "unsupported";
    }
    // PID nativo
    if (!m.pid) return "unknown";
    if (!supportKnown || !supportedPids) return "unknown";
    return supportedPids.has(m.pid.toUpperCase()) ? "supported" : "unsupported";
  };

  const available = METRICS_CATALOG.filter((m) => !m.powertrains || m.powertrains.includes(powertrain));
  const searched = q
    ? available.filter((m) =>
        m.label.toLowerCase().includes(q.toLowerCase()) ||
        m.key.toLowerCase().includes(q.toLowerCase()) ||
        m.description.toLowerCase().includes(q.toLowerCase()),
      )
    : available;
  const scoped = scope === "active"
    ? searched.filter((m) => activeSet.has(m.key))
    : searched;
  const filtered = hideUnsupported
    ? scoped.filter((m) => classify(m) !== "unsupported")
    : scoped;

  // Suportados primeiro, depois desconhecidos (sem PID/sem dado), por último não suportados.
  const rank = (s: "supported" | "unsupported" | "unknown") =>
    s === "supported" ? 0 : s === "unknown" ? 1 : 2;
  filtered.sort((a, b) => rank(classify(a)) - rank(classify(b)));

  const byCategory = filtered.reduce<Record<string, MetricDef[]>>((acc, m) => {
    (acc[m.category] ??= []).push(m); return acc;
  }, {});

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-md max-h-[85vh] overflow-hidden flex flex-col p-0 gap-0"
        style={{ background: "var(--obd-bg, #070a0d)", color: "var(--obd-fg, #f8fafc)", border: "1px solid rgba(34,197,94,.28)" }}
      >
        <DialogHeader className="px-5 pt-5 pb-3 border-b" style={{ borderColor: "var(--obd-border, rgba(255,255,255,.08))" }}>
          <DialogTitle className="text-base font-black obd-neon-text">{title}</DialogTitle>
          <p className="text-[11px]" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>Compatível com {powertrain}</p>
        </DialogHeader>

        <div className="px-5 py-3 border-b space-y-2" style={{ background: "rgba(255,255,255,.035)", borderColor: "var(--obd-border, rgba(255,255,255,.08))" }}>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4" style={{ color: "#22c55e" }} />
            <Input
              value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar métrica..."
              className="pl-9 h-9"
              style={{ background: "var(--obd-surface, #0d1218)", borderColor: "var(--obd-border, rgba(255,255,255,.08))", color: "var(--obd-fg, #f8fafc)" }}
            />
          </div>
          {/* Segmented "Todos | Somente ativos" */}
          <div className="flex items-center gap-1 p-1 rounded-lg" style={{ background: "rgba(255,255,255,.04)", border: "1px solid var(--obd-border, rgba(255,255,255,.08))" }}>
            {([
              { k: "all", label: `Todos (${available.length})` },
              { k: "active", label: `Ativos (${activeKeys.length})` },
            ] as const).map((opt) => {
              const sel = scope === opt.k;
              return (
                <button
                  key={opt.k}
                  type="button"
                  onClick={() => setScope(opt.k)}
                  className="flex-1 px-2 py-1.5 rounded-md text-[11px] font-black transition"
                  style={{
                    background: sel ? "rgba(34,197,94,.18)" : "transparent",
                    color: sel ? "#22c55e" : "var(--obd-fg-muted, #a1a1aa)",
                    border: `1px solid ${sel ? "rgba(34,197,94,.55)" : "transparent"}`,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {supportKnown && supportedPids && (
            <div className="flex items-center justify-between text-[11px]">
              <span style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>
                ECU informou {supportedPids.size} PIDs (SAE J1979)
              </span>
              <button
                type="button"
                onClick={() => setHideUnsupported((v) => !v)}
                className="px-2 py-1 rounded-md font-black"
                style={{
                  background: hideUnsupported ? "rgba(34,197,94,.15)" : "rgba(255,255,255,.04)",
                  border: `1px solid ${hideUnsupported ? "rgba(34,197,94,.55)" : "var(--obd-border, rgba(255,255,255,.08))"}`,
                  color: hideUnsupported ? "#22c55e" : "var(--obd-fg-muted, #a1a1aa)",
                }}
              >
                {hideUnsupported ? "Mostrando só suportados" : "Ocultar não suportados"}
              </button>
            </div>
          )}
        </div>

        <div className="overflow-y-auto flex-1 p-3 space-y-4">
          {Object.entries(byCategory).map(([cat, items]) => (
            <div key={cat}>
              <p className="text-[10px] uppercase tracking-[0.2em] font-black px-2 mb-1.5" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>
                {CAT_LABEL[cat] ?? cat}
              </p>
              <div className="space-y-1">
                {items.map((m) => {
                  const Icon = m.icon;
                  const active = currentKey === m.key;
                  const starred = starredKeys.includes(m.key);
                  const isActive = activeSet.has(m.key);
                  const sup = classify(m);
                  const isUnsupported = sup === "unsupported";
                  return (
                    <div
                      key={m.key}
                      className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-colors ${
                        active ? "border" : "border border-transparent"
                      } ${isUnsupported ? "opacity-60" : ""}`}
                      style={{
                        background: isActive ? "rgba(34,197,94,.10)" : active ? "rgba(34,197,94,.12)" : "rgba(255,255,255,.025)",
                        borderColor: isActive ? "rgba(34,197,94,.45)" : active ? "rgba(34,197,94,.55)" : "transparent",
                      }}
                      onClick={() => { onSelect(m.key); onOpenChange(false); }}
                      title={isUnsupported ? "A ECU não respondeu a este PID no PID Discovery." : undefined}
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 relative"
                        style={{ background: m.color + "15", color: m.color }}
                      >
                        <Icon className="w-4 h-4" />
                        {isActive && (
                          <span
                            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full"
                            style={{ background: "#22c55e", boxShadow: "0 0 6px rgba(34,197,94,.8)" }}
                            aria-label="Ativo no painel"
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-black truncate" style={{ color: "var(--obd-fg, #f8fafc)" }}>{m.label}</p>
                          {isActive && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded" style={{ background: "rgba(34,197,94,.22)", color: "#22c55e", border: "1px solid rgba(34,197,94,.45)" }}>ATIVO</span>
                          )}
                          {!isActive && sup === "supported" && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded" style={{ background: "rgba(34,197,94,.15)", color: "#22c55e" }}>OK</span>
                          )}
                          {isUnsupported && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded" style={{ background: "rgba(161,161,170,.15)", color: "#a1a1aa" }}>N/SUP</span>
                          )}
                        </div>
                        <p className="text-[11px] truncate" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>{m.description}</p>
                      </div>
                      {onToggleStar && (
                        <Button
                          variant="ghost" size="sm"
                          className="h-8 w-8 p-0 shrink-0"
                          onClick={(e) => { e.stopPropagation(); onToggleStar(m.key); }}
                          title="Adicionar/remover do meu painel"
                        >
                          <Star className={`w-4 h-4 ${starred ? "fill-amber-400 text-amber-400" : "text-zinc-300"}`} />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-center text-sm text-zinc-400 py-8">Nenhuma métrica encontrada.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
