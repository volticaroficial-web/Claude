import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Capacitor config — VoltiCar app nativo (iOS + Android).
 *
 * server.url aponta para o site em produção: o app é uma "moldura nativa"
 * que carrega hub.volticar.com.br. Atualizações de UI no site aparecem
 * instantaneamente no app, sem precisar re-submeter às lojas.
 *
 * Para desenvolvimento local, troque server.url por http://192.168.x.x:8080
 * (IP da máquina na rede do celular) ou comente para usar o bundle empacotado.
 */
const config: CapacitorConfig = {
  appId: "br.com.volticar.hub",
  appName: "VoltiCar",
  webDir: "dist",
  server: {
    url: "https://hub.volticar.com.br",
    cleartext: false,
    androidScheme: "https",
  },
  ios: {
    // "never" evita que o WKWebView adicione inset automático e é pré-requisito
    // para desativar o bounce (rubber-band) ao puxar a tela para baixo.
    contentInset: "never",
    scrollEnabled: true,
    backgroundColor: "#ffffff",
    // Habilita o gesto nativo de "voltar arrastando da borda esquerda" do
    // WKWebView — usuário volta como em qualquer app iOS nativo.
    // @ts-expect-error - allowsBackForwardNavigationGestures é aplicado
    // pelo runtime iOS do Capacitor ao WKWebView.
    allowsBackForwardNavigationGestures: true,
    // iOS: include only plugins that have a valid iOS native implementation.
    // @e-is/capacitor-bluetooth-serial is Android-only in this project and
    // makes `cap sync ios` fail before the CI script can edit the Podfile.
    includePlugins: [
      "@capacitor/app",
      "@capacitor/camera",
      "@capacitor/geolocation",
      "@capacitor/preferences",
      "@capacitor/push-notifications",
      "@capacitor/share",
      "@capacitor/splash-screen",
      "@capacitor/status-bar",
      // BLE via CoreBluetooth — Web Bluetooth não existe no iOS, esse é o
      // único caminho para conectar ELM327 BLE no iPhone/iPad.
      "@capacitor-community/bluetooth-le",
    ],
  },
  android: {
    backgroundColor: "#ffffff",
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
      backgroundColor: "#ffffff",
      androidSplashResourceName: "splash",
      showSpinner: false,
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    StatusBar: {
      // "LIGHT" no Capacitor = ícones/hora ESCUROS sobre fundo claro.
      style: "LIGHT",
      backgroundColor: "#ffffff",
      overlaysWebView: false,
    },
  },
};

export default config;
