import { Bluetooth, Car, Smartphone, CheckCircle2, AlertTriangle, Plug } from "lucide-react";

/**
 * Passo-a-passo de conexão do dongle OBD2.
 * Layout horizontal com scroll-snap para não ocupar muito espaço vertical.
 */
export function ConnectionInstructions({ compact = false }: { compact?: boolean }) {
  const steps = [
    { icon: Plug, title: "1. Plugue", desc: "Encaixe o ELM327/OBD2 na porta abaixo do volante. LED do dongle acende." },
    { icon: Car, title: "2. Ignição", desc: "Gire a chave para 'ON' — sem dar partida. Em elétricos, ligue o painel." },
    { icon: Bluetooth, title: "3. Pareie", desc: "Pareie 'OBDII' ou 'Vgate' no Bluetooth. Senha 1234 ou 0000." },
    { icon: Smartphone, title: "4. Conecte", desc: "Toque em 'Conectar dongle' aqui e conceda a permissão." },
    { icon: CheckCircle2, title: "5. Pronto", desc: "Status vira 'Conectado' e os mostradores recebem dados ao vivo." },
  ];

  return (
    <div className="space-y-2">
      {!compact && (
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 min-w-0">
            <Bluetooth className="w-4 h-4 shrink-0" style={{ color: "#22c55e" }} />
            <p className="font-bold text-[12px] truncate" style={{ color: "var(--obd-fg, #fff)" }}>
              Como conectar o OBD2
            </p>
          </div>
          <span className="text-[10px] shrink-0" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>
            5 passos · &lt; 2 min
          </span>
        </div>
      )}

      {/* Carrossel horizontal */}
      <div
        className="flex gap-2 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1"
        style={{ scrollbarWidth: "thin" }}
      >
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.title}
              className="snap-start shrink-0 rounded-xl p-3 flex flex-col gap-1.5"
              style={{
                width: "180px",
                background: "color-mix(in oklab, var(--obd-surface, #0b1117) 80%, transparent)",
                border: "1px solid var(--obd-border, rgba(255,255,255,.08))",
              }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: "rgba(34,197,94,.12)", color: "#22c55e", border: "1px solid rgba(34,197,94,.3)" }}
              >
                <Icon className="w-4 h-4" />
              </div>
              <p className="font-bold text-[12px]" style={{ color: "var(--obd-fg, #fff)" }}>
                {s.title}
              </p>
              <p className="text-[10.5px] leading-snug" style={{ color: "var(--obd-fg-muted, #a1a1aa)" }}>
                {s.desc}
              </p>
            </div>
          );
        })}
      </div>

      <div
        className="rounded-lg p-2 flex gap-2 items-start"
        style={{ background: "rgba(245,158,11,.08)", border: "1px solid rgba(245,158,11,.3)" }}
      >
        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: "#f59e0b" }} />
        <p className="text-[10.5px] leading-snug" style={{ color: "var(--obd-fg-muted, #fbbf24)" }}>
          <strong>Não pareou?</strong> Reinicie o Bluetooth, desplugue/replugue o dongle e tente de novo.
        </p>
      </div>
    </div>
  );
}
