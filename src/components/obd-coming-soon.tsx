import { useEffect, useState } from "react";
import { useAffiliateLink } from "@/components/obd-buy-adapter";
import { createPortal } from "react-dom";
import {
  Activity, AlertTriangle, Bell, Bluetooth, Brain, ChevronLeft, ChevronRight,
  FileText, Gauge, Rocket, Share2, ShieldCheck, ShoppingCart, Sparkles, X, Cable,
} from "lucide-react";
import { ObdInterestModal } from "@/components/obd-interest-modal";


type Slide = {
  kicker: string;
  title: string;
  subtitle: string;
  body: React.ReactNode;
  accent: string; // tailwind gradient
  icon: React.ComponentType<{ className?: string }>;
};

const SLIDES: Slide[] = [
  {
    kicker: "EM ESTRUTURAÇÃO",
    title: "VoltiCar OBD2",
    subtitle: "Diagnóstico profissional para seu veículo elétrico.",
    body: (
      <p className="text-white/80 text-base md:text-lg leading-relaxed max-w-xl">
        Estamos finalizando um módulo de diagnóstico de verdade — leitura ao vivo de PIDs oficiais SAE J1979,
        análise de DTC com IA e laudo técnico assinado. Nada de dados fake ou demonstrações maquiadas.
      </p>
    ),
    accent: "from-emerald-500 to-teal-600",
    icon: Activity,
  },
  {
    kicker: "JÁ FUNCIONANDO",
    title: "O que está pronto hoje",
    subtitle: "Funcionalidades em operação no beta fechado.",
    body: (
      <ul className="space-y-3 text-white/90 text-sm md:text-base">
        {[
          { icon: Gauge, text: "Diagnóstico ao vivo (RPM, tensão, temperatura, SoC, SoH e +33 PIDs)" },
          { icon: Brain, text: "Leitura e laudo de DTCs com IA, em português" },
          { icon: ShieldCheck, text: "State of Health da bateria com detecção automática por fabricante" },
          { icon: Bell, text: "Alertas configuráveis por PID (temperatura, tensão, etc.)" },
          { icon: FileText, text: "Relatórios PDF profissionais por sessão" },
          { icon: Share2, text: "Sessão compartilhada read-only com oficina" },
        ].map(({ icon: Icon, text }, i) => (
          <li key={i} className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4 text-emerald-300" />
            </div>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    ),
    accent: "from-blue-600 to-cyan-600",
    icon: Sparkles,
  },
  {
    kicker: "ROADMAP",
    title: "O que vem aí",
    subtitle: "Próximas entregas em desenvolvimento.",
    body: (
      <ul className="space-y-3 text-white/90 text-sm md:text-base">
        {[
          "Freeze Frame (Mode 02) — captura do instante da falha",
          "Monitores de prontidão (Readiness) para inspeção",
          "Comparativo entre sessões e tendências históricas",
          "Manutenção preditiva por degradação de PIDs",
          "Integração direta com agendamento em oficina parceira",
          "App nativo Android com notificações push de alertas críticos",
        ].map((text, i) => (
          <li key={i} className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0 text-[11px] font-black text-black">
              {i + 1}
            </div>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    ),
    accent: "from-amber-500 to-orange-600",
    icon: Rocket,
  },
  {
    kicker: "COMPATIBILIDADE",
    title: "Hardware e navegador",
    subtitle: "Funciona com adaptadores ELM327 padrão de mercado.",
    body: (
      <div className="space-y-4 text-white/90 text-sm md:text-base">
        <div className="flex items-start gap-3">
          <Bluetooth className="w-5 h-5 text-blue-300 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Bluetooth BLE</p>
            <p className="text-white/70 text-sm">Vgate iCar Pro BLE, OBDLink CX e similares.</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Cable className="w-5 h-5 text-emerald-300 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Serial / USB</p>
            <p className="text-white/70 text-sm">ELM327 v1.5 Classic via pareamento Windows ou cabo USB.</p>
          </div>
        </div>
        <div className="bg-amber-500/15 border border-amber-400/40 rounded-xl p-3 flex gap-2 mt-2">
          <AlertTriangle className="w-4 h-4 text-amber-300 mt-0.5 shrink-0" />
          <p className="text-amber-100 text-xs leading-relaxed">
            Requer Chrome ou Edge (Desktop ou Android). Safari/iOS não tem suporte a Web Bluetooth/Serial.
          </p>
        </div>
      </div>
    ),
    accent: "from-violet-600 to-fuchsia-600",
    icon: Bluetooth,
  },
  {
    kicker: "ACESSO",
    title: "Quer testar primeiro?",
    subtitle: "O módulo está em beta fechado — abrindo gradualmente.",
    body: (
      <p className="text-white/80 text-base md:text-lg leading-relaxed max-w-xl">
        Avisamos por notificação assim que liberarmos o acesso para você. Você também pode prosseguir agora
        para ver a estrutura do painel — algumas funções podem estar restritas.
      </p>
    ),
    accent: "from-rose-600 to-pink-600",
    icon: Bell,
  },
];

export function ObdComingSoon({
  open,
  onClose,
  onContinue,
}: {
  open: boolean;
  onClose: () => void;
  onContinue: () => void;
}) {
  const [i, setI] = useState(0);
  const [mounted, setMounted] = useState(false);

  const [interestOpen, setInterestOpen] = useState(false);
  const { open: openAffiliate } = useAffiliateLink("beta-modal");

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { if (open) setI(0); }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((v) => Math.min(v + 1, SLIDES.length - 1));
      if (e.key === "ArrowLeft") setI((v) => Math.max(v - 1, 0));
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  const slide = SLIDES[i];
  const Icon = slide.icon;
  const isLast = i === SLIDES.length - 1;


  return createPortal(
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      {/* Background gradient that morphs per slide */}
      <div
        key={`bg-${i}`}
        className={`absolute inset-0 bg-gradient-to-br ${slide.accent} opacity-30 animate-fade-in transition-opacity duration-700`}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at top, rgba(255,255,255,0.08), transparent 60%), radial-gradient(ellipse at bottom, rgba(0,0,0,0.6), transparent 60%)",
        }}
      />

      {/* Close */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 md:top-6 md:right-6 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md flex items-center justify-center text-white transition z-10"
        aria-label="Fechar"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Progress dots */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
        {SLIDES.map((_, idx) => (
          <button
            key={idx}
            onClick={() => setI(idx)}
            className={`h-1.5 rounded-full transition-all ${
              idx === i ? "w-8 bg-white" : "w-1.5 bg-white/30 hover:bg-white/50"
            }`}
            aria-label={`Slide ${idx + 1}`}
          />
        ))}
      </div>

      {/* Slide content */}
      <div className="relative z-[1] w-full max-w-3xl px-6 md:px-12 py-20 md:py-12">
        <div key={i} className="animate-fade-in">
          <div className="flex items-center gap-3 mb-5">
            <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${slide.accent} flex items-center justify-center shadow-lg`}>
              <Icon className="w-6 h-6 text-white" />
            </div>
            <span className="text-white/60 text-[10px] md:text-xs font-black tracking-[0.2em]">
              {slide.kicker}
            </span>
          </div>
          <h1 className="text-white text-3xl md:text-5xl font-black leading-tight mb-2">
            {slide.title}
          </h1>
          <p className="text-white/70 text-base md:text-xl mb-6 md:mb-8">{slide.subtitle}</p>
          <div className="text-left">{slide.body}</div>
          <button
            type="button"
            onClick={openAffiliate}
            className="mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-500/10 px-4 py-2 text-emerald-200 text-xs md:text-sm font-bold hover:bg-emerald-500/20 transition"
          >
            <ShoppingCart className="w-4 h-4" /> Comprar o adaptador OBD2 recomendado
          </button>
          <p className="mt-2 text-white/40 text-[11px] max-w-md">
            Produto físico vendido por parceiro, aberto no navegador. Evite clones baratos do ELM327 — eles respondem comandos incompletos.
          </p>
        </div>
      </div>

      {/* Nav buttons */}
      <div className="absolute bottom-6 md:bottom-10 left-0 right-0 px-6 md:px-12 flex items-center justify-between z-10">
        <button
          onClick={() => setI((v) => Math.max(v - 1, 0))}
          disabled={i === 0}
          className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md flex items-center justify-center text-white transition disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Anterior"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {isLast ? (
          <button
            onClick={() => setInterestOpen(true)}
            className="px-6 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-bold transition shadow-lg flex items-center gap-1.5"
          >
            <Bell className="w-4 h-4" /> Me avise quando liberar
          </button>
        ) : (
          <button
            onClick={() => setI((v) => Math.min(v + 1, SLIDES.length - 1))}
            className="px-6 py-3 rounded-full bg-white text-black text-sm font-bold hover:bg-white/90 transition shadow-lg flex items-center gap-1"
          >
            Próximo <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      <ObdInterestModal open={interestOpen} onClose={() => setInterestOpen(false)} />
    </div>,
    document.body,
  );
}

