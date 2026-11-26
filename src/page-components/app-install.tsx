import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Download, Share, Smartphone, CheckCircle, ArrowLeft, Zap, ArrowUp } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function AppInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const appUrl = typeof window !== "undefined" ? window.location.origin + BASE + "/" : BASE + "/";

  useEffect(() => {
    const ua = navigator.userAgent;
    setIsIOS(/iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);

    if ((window.navigator as any).standalone === true) {
      setIsInstalled(true);
    }

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  async function handleInstall() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") setIsInstalled(true);
      setDeferredPrompt(null);
    }
  }

  return (
    <Layout>
      <div className="min-h-screen bg-background pb-32 md:pb-10">
        <div className="max-w-2xl mx-auto px-4 py-10">
          {/* Back */}
          <Link href="/">
            <button className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors text-sm mb-8">
              <ArrowLeft className="w-4 h-4" />
              Voltar ao início
            </button>
          </Link>

          {/* Hero */}
          <div className="text-center mb-10">
            <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center mx-auto mb-5">
              <Zap className="w-10 h-10 text-primary" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              Baixe o App VoltiCar
            </h1>
            <p className="text-muted-foreground text-lg">
              Acesse oficinas, sua garagem e serviços direto da tela inicial do seu celular.
            </p>
          </div>

          {isInstalled ? (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-6 text-center mb-8">
              <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
              <h2 className="text-xl font-bold text-foreground mb-1">App instalado!</h2>
              <p className="text-muted-foreground">
                A VoltiCar já está na tela inicial do seu dispositivo.
              </p>
            </div>
          ) : (
            <>
              {/* Botão de instalação nativa (Android) */}
              {deferredPrompt && (
                <div className="mb-8">
                  <Button
                    size="lg"
                    className="w-full h-14 text-base font-bold gap-2"
                    onClick={handleInstall}
                  >
                    <Download className="w-5 h-5" />
                    Instalar Agora
                  </Button>
                </div>
              )}

              {/* iOS Instructions — SEMPRE visível */}
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-5 mb-8">
                <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-amber-500" />
                  Instalar no iPhone / iPad
                </h3>
                <ol className="space-y-3 text-sm text-muted-foreground">
                  <li className="flex items-start gap-3">
                    <span className="bg-amber-500/20 text-amber-700 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">1</span>
                    <span>Toque no botão <strong className="text-foreground">Compartilhar</strong> <Share className="w-3.5 h-3.5 inline mx-0.5" /> na barra inferior do Safari</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="bg-amber-500/20 text-amber-700 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">2</span>
                    <span>Role para baixo e toque em <strong className="text-foreground">"Adicionar à Tela de Início"</strong></span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="bg-amber-500/20 text-amber-700 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">3</span>
                    <span>Toque em <strong className="text-foreground">"Adicionar"</strong> no canto superior direito</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="bg-amber-500/20 text-amber-700 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">4</span>
                    <span>Pronto! O ícone da VoltiCar aparecerá na sua tela inicial</span>
                  </li>
                </ol>
                <div className="mt-4 p-3 bg-white/50 rounded-xl border border-amber-500/10">
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <ArrowUp className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    Dica: o botão de compartilhar fica no centro da barra inferior do Safari
                  </p>
                </div>
              </div>

              {/* Android Instructions */}
              {!isIOS && !deferredPrompt && (
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-5 mb-8">
                  <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                    <Smartphone className="w-5 h-5 text-blue-500" />
                    Instalar no Android
                  </h3>
                  <ol className="space-y-3 text-sm text-muted-foreground">
                    <li className="flex items-start gap-3">
                      <span className="bg-blue-500/20 text-blue-700 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">1</span>
                      <span>Toque no menu <strong className="text-foreground">⋮</strong> (três pontos) no canto superior direito do Chrome</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="bg-blue-500/20 text-blue-700 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">2</span>
                      <span>Toque em <strong className="text-foreground">"Adicionar à tela inicial"</strong></span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="bg-blue-500/20 text-blue-700 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">3</span>
                      <span>Pronto! O app VoltiCar estará na tela inicial do seu celular</span>
                    </li>
                  </ol>
                </div>
              )}
            </>
          )}

          {/* Features */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { icon: Zap, title: "Rápido", desc: "Acesso instantâneo sem digitar URL" },
              { icon: Smartphone, title: "Nativo", desc: "Funciona como app de verdade" },
              { icon: CheckCircle, title: "Offline", desc: "Mapas e dados em cache" },
            ].map((f) => (
              <div key={f.title} className="bg-card border border-border rounded-xl p-4 text-center">
                <f.icon className="w-6 h-6 text-primary mx-auto mb-2" />
                <h3 className="font-semibold text-foreground text-sm">{f.title}</h3>
                <p className="text-muted-foreground text-xs mt-0.5">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
