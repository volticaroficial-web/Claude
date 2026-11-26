import { useEffect, useState } from "react";
import { Layout } from "@/components/layout";
import { useIsIosApp } from "@/hooks/use-ios-app";

import { DonateWithMpCard } from "@/components/donate-with-mp";
import { FundingGoalsList } from "@/components/funding-goals-list";
import { SupportersList } from "@/components/supporters-list";
import { DonationThanksCard } from "@/components/donation-thanks-card";
import { Heart, Server, Map, Cpu, Shield } from "lucide-react";

export default function ApoiarPage() {
  const [thanksRef, setThanksRef] = useState<string | null>(null);
  const isIosApp = useIsIosApp();
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const ref = sp.get("obrigado");
    if (ref) setThanksRef(ref);
  }, []);

  function closeThanks() {
    setThanksRef(null);
    const url = new URL(window.location.href);
    ["apoiar", "obrigado", "payment_id", "collection_id", "collection_status", "payment_type", "preference_id", "status"].forEach((k) => url.searchParams.delete(k));
    window.history.replaceState({}, "", url.toString());
  }

  if (isIosApp) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-16 max-w-lg text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 mb-4">
            <Heart className="w-7 h-7 fill-emerald-500" />
          </div>
          <h1 className="fluid-2xl font-bold tracking-tight mb-2">Obrigado por usar a VoltiCar</h1>
          <p className="text-muted-foreground">
            A VoltiCar é gratuita e independente. Aqui no app você aproveita todos os recursos
            sem custo: garagem, mapa de recarga, diagnóstico OBD e classificados.
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-10 max-w-3xl">
        {thanksRef && (
          <div className="mb-6">
            <DonationThanksCard refId={thanksRef} onClose={closeThanks} />
          </div>
        )}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 mb-4">
            <Heart className="w-7 h-7 fill-rose-500" />
          </div>
          <h1 className="fluid-3xl font-bold tracking-tight mb-2">Apoie a VoltiCar</h1>
          <p className="text-muted-foreground max-w-lg mx-auto">
            A VoltiCar é gratuito e independente. Sua contribuição ajuda a manter servidores,
            APIs e novas funcionalidades pra quem dirige (ou pretende dirigir) elétrico no Brasil.
          </p>
        </div>

        {/* Missão */}
        <div className="rounded-2xl border bg-gradient-to-br from-emerald-50 via-white to-sky-50 p-6 mb-6">
          <h2 className="font-bold text-lg mb-2">Nossa missão</h2>
          <p className="text-sm text-slate-700 leading-relaxed mb-3">
            A VoltiCar está sendo construída por uma pequena equipe apaixonada por mobilidade elétrica.
          </p>
          <p className="text-sm text-slate-700 leading-relaxed mb-3">
            Nosso objetivo é criar a <strong>maior plataforma brasileira para proprietários de veículos
            elétricos e híbridos</strong>, oferecendo informações, marketplace, IA automotiva, histórico
            do veículo e ferramentas que realmente fazem diferença.
          </p>
          <p className="text-sm text-slate-700 leading-relaxed">
            Se a VoltiCar já ajudou você ou se acredita nesse projeto, considere fazer uma contribuição.
            Qualquer valor nos ajuda a continuar evoluindo, manter a infraestrutura no ar e seguir
            independentes.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          {[
            { icon: Server, label: "Servidores" },
            { icon: Map, label: "Mapa de recarga" },
            { icon: Cpu, label: "Diagnóstico OBD" },
            { icon: Shield, label: "Sem anúncios invasivos" },
          ].map(({ icon: Icon, label }) => (
            <div key={label} className="rounded-xl border bg-card p-3 text-center">
              <Icon className="w-5 h-5 mx-auto mb-1.5 text-primary" />
              <div className="text-xs font-medium">{label}</div>
            </div>
          ))}
        </div>

        <div className="space-y-6">
          <DonateWithMpCard />
          <SupportersList />
          <FundingGoalsList />
        </div>


        <p className="text-center text-xs text-muted-foreground mt-6">
          Doação voluntária, sem contrapartida. Você recebe nosso muito obrigado 💚
        </p>
      </div>
    </Layout>
  );
}
