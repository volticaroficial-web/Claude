import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Smartphone, Zap, CheckCircle, Apple, Globe } from "lucide-react";

/**
 * Página /baixar — landing pública para download do app VoltiCar.
 *
 * Estratégia:
 *  - Android → botão "Disponível no Google Play" (link direto pra loja)
 *  - iOS → instruções PWA (App Store em breve)
 *  - Desktop → QR Code + link Play Store
 */

// Package ID publicado na Play Store (teste aberto).
const PLAY_STORE_PACKAGE = "br.com.volticar.hub";
const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`;
const APP_STORE_URL = "https://apps.apple.com/br/app/volticar/id6791201667";
const qr = (url: string) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(url)}`;

export default function Baixar() {
  const [platform, setPlatform] = useState<"android" | "ios" | "desktop">("desktop");

  useEffect(() => {
    const ua = navigator.userAgent;
    if (/android/i.test(ua)) setPlatform("android");
    else if (/iPad|iPhone|iPod/.test(ua)) setPlatform("ios");
    else setPlatform("desktop");
  }, []);

  return (
    <Layout>
      <div className="min-h-screen bg-background pb-32 md:pb-10">
        <div className="max-w-2xl mx-auto px-4 py-10">
          <Link to="/" className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors text-sm mb-8">
            <ArrowLeft className="w-4 h-4" />
            Voltar ao início
          </Link>

          {/* Hero */}
          <div className="text-center mb-10">
            <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center mx-auto mb-5">
              <Zap className="w-10 h-10 text-primary" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              Baixe a VoltiCar
            </h1>
            <p className="text-muted-foreground text-lg">
              Classificados, recarga, oficinas e sua garagem digital de carros elétricos e híbridos.
            </p>
          </div>

          {/* Android — Google Play badge */}
          {platform === "android" && (
            <div className="mb-8 text-center">
              <a
                href={PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block hover:opacity-90 transition-opacity"
              >
                <img
                  src="https://play.google.com/intl/en_us/badges/static/images/badges/pt-br_badge_web_generic.png"
                  alt="Disponível no Google Play"
                  className="h-16 mx-auto"
                />
              </a>
              <p className="text-xs text-muted-foreground mt-3">
                Versão em teste aberto — download livre pra qualquer usuário Android.
              </p>
            </div>
          )}

          {/* Desktop — QR Codes das duas lojas */}
          {platform === "desktop" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
              {[
                { label: "Android", store: "Google Play", url: PLAY_STORE_URL, icon: Smartphone },
                { label: "iPhone e iPad", store: "App Store", url: APP_STORE_URL, icon: Apple },
              ].map((s) => (
                <div key={s.store} className="bg-card border border-border rounded-2xl p-5 text-center">
                  <h2 className="text-base font-bold text-foreground mb-1">{s.label}</h2>
                  <p className="text-xs text-muted-foreground mb-4">
                    Escaneie com a câmera do celular
                  </p>
                  <div className="bg-white p-3 rounded-xl inline-block mb-4">
                    <img
                      src={qr(s.url)}
                      alt={`QR Code para baixar a VoltiCar na ${s.store}`}
                      className="w-36 h-36"
                      width={144}
                      height={144}
                      loading="lazy"
                    />
                  </div>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="block">
                    <Button className="w-full gap-2">
                      <s.icon className="w-4 h-4" />
                      Abrir na {s.store}
                    </Button>
                  </a>
                </div>
              ))}
            </div>
          )}

          {/* iOS — App Store */}
          {platform === "ios" && (
            <div className="mb-8 text-center">
              <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="block">
                <Button size="lg" className="w-full gap-2">
                  <Apple className="w-5 h-5" />
                  Baixar na App Store
                </Button>
              </a>
              <p className="text-xs text-muted-foreground mt-3">
                Compatível com iPhone e iPad.
              </p>
              <Link to="/app-install" className="inline-block mt-4">
                <Button variant="ghost" size="sm" className="gap-2">
                  <Globe className="w-4 h-4" />
                  Prefiro usar a versão web
                </Button>
              </Link>
            </div>
          )}

          {/* Features */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
            {[
              { icon: Zap, title: "Rápido", desc: "Notificações push em tempo real" },
              { icon: Smartphone, title: "Nativo", desc: "App Android e iOS" },
              { icon: CheckCircle, title: "Grátis", desc: "Download livre para todos" },
            ].map((f) => (
              <div key={f.title} className="bg-card border border-border rounded-xl p-4 text-center">
                <f.icon className="w-6 h-6 text-primary mx-auto mb-2" />
                <h3 className="font-semibold text-foreground text-sm">{f.title}</h3>
                <p className="text-muted-foreground text-xs mt-0.5">{f.desc}</p>
              </div>
            ))}
          </div>

          {/* Fallback web */}
          <div className="text-center text-sm text-muted-foreground">
            Prefere usar no navegador?{" "}
            <Link to="/" className="text-primary hover:underline">
              Acesse hub.volticar.com.br
            </Link>
          </div>
        </div>
      </div>
    </Layout>
  );
}
