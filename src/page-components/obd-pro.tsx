// OBD Pro — entrada única.
// Paridade total desktop ↔ mobile: renderiza a mesma implementação rica
// (tema Cyber, customização de mostradores, BMS, AppLock, SessionDetailModal,
// painel admin de demo, instruções de conexão, etc).
// No desktop, distribuímos o app num cockpit de 3 colunas:
//   • coluna esquerda: identidade + dicas de uso
//   • coluna central: o app em "device frame" (mesma UI mobile)
//   • coluna direita: atalhos / status / changelog
// Sem alterar nenhuma funcionalidade.
import ObdProMobile from "@/page-components/obd-pro-mobile";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Bluetooth,
  Cpu,
  Gauge,
  ShieldCheck,
  Sparkles,
  Zap,
  Activity,
  BatteryCharging,
} from "lucide-react";

export default function ObdProV2() {
  const isMobile = useIsMobile();

  if (isMobile) return <ObdProMobile />;

  return (
    <div
      className="min-h-screen w-full px-6 py-8"
      style={{
        background:
          "radial-gradient(120% 80% at 50% 0%, #0f1115 0%, #06070a 60%, #000 100%)",
      }}
    >
      <div className="mx-auto w-full max-w-[1280px] grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,520px)_1fr] gap-6 items-start">
        {/* Coluna esquerda — identidade + dicas */}
        <aside className="hidden lg:flex flex-col gap-4 pt-4">
          <BrandCard />
          <TipsCard />
          <CompatCard />
        </aside>

        {/* Coluna central — o app */}
        <div className="relative justify-self-center w-full max-w-[520px]">
          <div
            className="relative rounded-[40px] overflow-hidden border"
            style={{
              borderColor: "rgba(34,197,94,0.30)",
              boxShadow:
                "0 30px 80px -20px rgba(0,0,0,0.8), 0 0 60px -20px rgba(34,197,94,0.45), 0 0 0 1px rgba(34,197,94,0.08) inset",
              background: "#000",
            }}
          >
            <ObdProMobile />
          </div>
        </div>

        {/* Coluna direita — status + recursos */}
        <aside className="hidden lg:flex flex-col gap-4 pt-4">
          <LiveStatusCard />
          <FeaturesCard />
          <ShortcutsCard />
        </aside>
      </div>
    </div>
  );
}

/* ---------- Painéis decorativos (sem lógica/funcionalidade) ---------- */

function Panel({
  children,
  accent = "rgba(34,197,94,0.25)",
}: {
  children: React.ReactNode;
  accent?: string;
}) {
  return (
    <div
      className="rounded-2xl border p-5 backdrop-blur-sm"
      style={{
        borderColor: accent,
        background:
          "linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.015))",
        boxShadow: "0 10px 40px -20px rgba(0,0,0,0.6)",
      }}
    >
      {children}
    </div>
  );
}

function BrandCard() {
  return (
    <Panel>
      <div className="flex items-center gap-2 mb-3">
        <span className="w-8 h-8 rounded-xl grid place-items-center bg-emerald-500/15 text-emerald-400">
          <Gauge className="w-4 h-4" />
        </span>
        <div>
          <p className="text-[10px] uppercase tracking-[0.25em] text-emerald-400/80 font-bold">
            OBD · APP
          </p>
          <p className="text-sm font-semibold text-white">Cockpit Pro</p>
        </div>
      </div>
      <p className="text-[12px] leading-relaxed text-white/60">
        Telemetria em tempo real do seu veículo — motor, bateria HV, BMS por
        célula, DTCs e relatórios. Mesma experiência do app mobile, agora
        otimizada para a sua área de trabalho.
      </p>
    </Panel>
  );
}

function TipsCard() {
  const tips = [
    { icon: Bluetooth, text: "Pareie o ELM327 antes de conectar." },
    { icon: Sparkles, text: "Personalize os mostradores no botão de estrela." },
    { icon: ShieldCheck, text: "Ative o App Lock em sessões longas." },
  ];
  return (
    <Panel accent="rgba(59,130,246,0.25)">
      <p className="text-[10px] uppercase tracking-[0.25em] text-blue-300/80 font-bold mb-3">
        Dicas rápidas
      </p>
      <ul className="space-y-2.5">
        {tips.map((t, i) => (
          <li key={i} className="flex items-start gap-2 text-[12px] text-white/70">
            <t.icon className="w-3.5 h-3.5 mt-0.5 text-blue-300 shrink-0" />
            <span>{t.text}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function CompatCard() {
  return (
    <Panel accent="rgba(168,85,247,0.25)">
      <p className="text-[10px] uppercase tracking-[0.25em] text-purple-300/80 font-bold mb-2">
        Compatibilidade
      </p>
      <p className="text-[12px] text-white/60 leading-relaxed">
        ELM327 v1.5+ via Bluetooth ou USB-OTG. Protocolos CAN, ISO, KWP e J1850.
        Suporte a montadoras BYD, GWM, Toyota, VW, Chevrolet e mais.
      </p>
    </Panel>
  );
}

function LiveStatusCard() {
  return (
    <Panel>
      <div className="flex items-center justify-between mb-3">
        <p className="text-[10px] uppercase tracking-[0.25em] text-emerald-400/80 font-bold">
          Sistema
        </p>
        <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          online
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[
          { icon: Activity, label: "Latência", value: "12ms" },
          { icon: Cpu, label: "Núcleo", value: "v2.4" },
          { icon: BatteryCharging, label: "Sessão", value: "ativa" },
          { icon: Zap, label: "Stream", value: "60Hz" },
        ].map((m, i) => (
          <div
            key={i}
            className="rounded-xl px-3 py-2 bg-white/5 border border-white/5"
          >
            <div className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-white/40 font-bold">
              <m.icon className="w-3 h-3" /> {m.label}
            </div>
            <p className="text-[13px] font-mono text-white mt-0.5">{m.value}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function FeaturesCard() {
  const items = [
    "Tema Cyber / Neon",
    "Mostradores customizáveis",
    "BMS por célula (24)",
    "Relatório PDF da sessão",
    "Diagnóstico com IA",
  ];
  return (
    <Panel accent="rgba(34,197,94,0.25)">
      <p className="text-[10px] uppercase tracking-[0.25em] text-emerald-400/80 font-bold mb-3">
        Recursos ativos
      </p>
      <ul className="space-y-1.5">
        {items.map((f, i) => (
          <li
            key={i}
            className="flex items-center gap-2 text-[12px] text-white/70"
          >
            <span className="w-1 h-1 rounded-full bg-emerald-400" />
            {f}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function ShortcutsCard() {
  const keys = [
    { k: "Espaço", v: "Iniciar/pausar" },
    { k: "R", v: "Gerar relatório" },
    { k: "L", v: "Bloquear app" },
  ];
  return (
    <Panel accent="rgba(245,158,11,0.25)">
      <p className="text-[10px] uppercase tracking-[0.25em] text-amber-300/80 font-bold mb-3">
        Atalhos
      </p>
      <ul className="space-y-2">
        {keys.map((s) => (
          <li
            key={s.k}
            className="flex items-center justify-between text-[12px] text-white/70"
          >
            <span>{s.v}</span>
            <kbd className="px-2 py-0.5 rounded bg-white/10 border border-white/10 text-[10px] font-mono text-white/80">
              {s.k}
            </kbd>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
