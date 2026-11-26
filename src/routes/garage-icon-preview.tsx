import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/garage-icon-preview")({
  ssr: false,
  component: Preview,
});

function VariantA({ active }: { active: boolean }) {
  // Contorno fino preciso, sem preenchimento
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none"
      stroke={active ? "#f59e0b" : "currentColor"}
      strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round"
      style={{ filter: active ? "drop-shadow(0 0 6px rgba(251,191,36,.9))" : "none" }}>
      <path d="M6 9 L6 7 L9 7 L10 5 L15 5 L15 8 L18 8 L18 11 L20 11 L20 16 L18 16 L18 18 L7 18 C5.3 18 4 16.7 4 15 L4 12 C4 10.3 5.3 9 6 9 Z" />
    </svg>
  );
}

function VariantB({ active }: { active: boolean }) {
  // Contorno arredondado, mais "cartoon", traço médio
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none"
      stroke={active ? "#fbbf24" : "currentColor"}
      strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
      style={{ filter: active ? "drop-shadow(0 0 8px rgba(251,191,36,1)) drop-shadow(0 0 14px rgba(251,191,36,.6))" : "none" }}>
      <path d="M6.5 9 V7.5 H9.5 L10.5 5.5 H14.5 V8.5 H17.5 V11 H19.5 V15.5 H17.5 V17.5 H7.5 C6 17.5 5 16.5 5 15 V11.5 C5 10 5.5 9 6.5 9 Z" />
      <circle cx="10" cy="12.5" r="0.7" fill={active ? "#fbbf24" : "currentColor"} stroke="none" />
      <circle cx="14" cy="14" r="0.7" fill={active ? "#fbbf24" : "currentColor"} stroke="none" />
    </svg>
  );
}

function VariantC({ active }: { active: boolean }) {
  // Estilo "neon outline" duplo — só linhas, brilho forte quando ativo
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none"
      stroke={active ? "#fde047" : "currentColor"}
      strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round"
      style={{ filter: active ? "drop-shadow(0 0 4px #fbbf24) drop-shadow(0 0 10px rgba(251,191,36,.8))" : "none" }}>
      <path d="M6 9 L6 7 L9 7 L10 5 L15 5 L15 8 L18 8 L18 11 L20 11 L20 16 L18 16 L18 18 L7 18 C5.3 18 4 16.7 4 15 L4 12 C4 10.3 5.3 9 6 9 Z" />
      <path d="M8 11 L8 16 M11 11 L11 16 M14 11 L14 16" opacity={0.7} />
    </svg>
  );
}

function Cell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 p-6 rounded-xl bg-card border">
      <div className="text-xs text-muted-foreground">{title}</div>
      <div className="flex items-center gap-8">
        <div className="flex flex-col items-center gap-2">
          <div className="text-[10px] text-muted-foreground">inativo</div>
          <div className="text-foreground/85">{children && (children as any)[0]}</div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="text-[10px] text-muted-foreground">ativo</div>
          <div>{children && (children as any)[1]}</div>
        </div>
      </div>
    </div>
  );
}

function Preview() {
  return (
    <div className="min-h-screen p-8 bg-background">
      <h1 className="text-xl font-semibold mb-6">Modelos da luz de injeção — sem fundo</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl">
        <Cell title="Modelo A — contorno fino">
          {[<VariantA active={false} />, <VariantA active />]}
        </Cell>
        <Cell title="Modelo B — contorno arredondado + LEDs">
          {[<VariantB active={false} />, <VariantB active />]}
        </Cell>
        <Cell title="Modelo C — neon com linhas internas">
          {[<VariantC active={false} />, <VariantC active />]}
        </Cell>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Me diga qual modelo (A, B ou C) aplicar na aba Garagem.
      </p>
    </div>
  );
}
