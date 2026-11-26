/**
 * Tela de diagnóstico de Push Notifications.
 * Acesso restrito a admin. Use no aparelho com o APK instalado.
 *
 * Testa: permissão, registro de token FCM, gravação em push_subscriptions
 * e envio de push de teste para o próprio usuário (cada categoria).
 */
import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { useAuth } from "@/hooks/use-auth";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { sendNativePush } from "@/lib/push.functions";
import { isNative, isAndroid, platform } from "@/lib/native/platform";
import {
  registerNativePush,
  requestNativePushPermission,
} from "@/lib/native/push";
import {
  Bell, BellOff, BellRing, Check, X, Copy, RefreshCw,
  Wrench, MessageSquare, BatteryCharging, Megaphone, ShieldAlert,
} from "lucide-react";

type NativeFirebaseReadyResult = { ready: boolean; token?: string; reason?: string };
const NativeFirebaseReady = registerPlugin<{
  isReady: () => Promise<NativeFirebaseReadyResult>;
  getToken: () => Promise<NativeFirebaseReadyResult>;
}>("NativeFirebaseReady");

type LogEntry = { ts: string; kind: "info" | "ok" | "err" | "push"; msg: string };

export default function DebugPushPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const sendPush = useServerFn(sendNativePush);

  const [permission, setPermission] = useState<string>("?");
  const [token, setToken] = useState<string>("");
  const [tokenReason, setTokenReason] = useState<string>("");
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState(false);

  const log = useCallback((kind: LogEntry["kind"], msg: string) => {
    setLogs((l) => [{ ts: new Date().toLocaleTimeString(), kind, msg }, ...l].slice(0, 100));
  }, []);

  // Guard: admin only
  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/entrar" });
      return;
    }
    if (user.role !== "admin") {
      navigate({ to: "/" });
    }
  }, [user, loading, navigate]);

  const refreshStatus = useCallback(async () => {
    try {
      if (!isNative()) {
        setPermission("web (não nativo)");
        return;
      }
      const { PushNotifications } = await import("@capacitor/push-notifications");
      const p = await PushNotifications.checkPermissions();
      setPermission(p.receive);
      log("info", `Permissão atual: ${p.receive}`);
    } catch (e) {
      log("err", `Falha ao checar permissão: ${String(e)}`);
    }

    try {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (uid) {
        const { data: subs } = await supabase
          .from("push_subscriptions")
          .select("endpoint, platform, provider, updated_at")
          .eq("user_id", uid)
          .order("updated_at", { ascending: false })
          .limit(1);
        if (subs && subs.length > 0) {
          setSubscribed(true);
          setToken(subs[0].endpoint as string);
          log("ok", `Token salvo no banco (${subs[0].provider}/${subs[0].platform})`);
        } else {
          setSubscribed(false);
          log("info", "Nenhum token registrado em push_subscriptions");
        }
      }
    } catch (e) {
      log("err", `Falha ao consultar push_subscriptions: ${String(e)}`);
    }
  }, [log]);

  useEffect(() => {
    refreshStatus();
    // Listener ao vivo de pushes recebidos
    if (!isNative()) return;
    let cleanup = () => {};
    (async () => {
      try {
        const { PushNotifications } = await import("@capacitor/push-notifications");
        const h1 = await PushNotifications.addListener("pushNotificationReceived", (n) => {
          log("push", `📥 Recebido: ${n.title ?? "(sem título)"} — ${n.body ?? ""}`);
        });
        const h2 = await PushNotifications.addListener("pushNotificationActionPerformed", (a) => {
          log("push", `👆 Clicado: ${a.notification.title ?? ""}`);
        });
        cleanup = () => { h1.remove(); h2.remove(); };
      } catch (e) {
        log("err", `Listener falhou: ${String(e)}`);
      }
    })();
    return () => cleanup();
  }, [refreshStatus, log]);

  const handleRequestPermission = async () => {
    setBusy(true);
    try {
      await requestNativePushPermission();
      log("ok", "requestNativePushPermission concluído");
      await refreshStatus();
    } catch (e) {
      log("err", `Erro: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleGetFcmToken = async () => {
    setBusy(true);
    try {
      if (!isAndroid()) {
        log("info", "Token FCM só no Android. Use Register para iOS/APNs.");
        return;
      }
      const r = await NativeFirebaseReady.getToken();
      setToken(r.token ?? "");
      setTokenReason(r.reason ?? "");
      if (r.ready && r.token) log("ok", `Token FCM obtido (${r.token.slice(0, 24)}…)`);
      else log("err", `Firebase não pronto: ${r.reason ?? "sem motivo"}`);
    } catch (e) {
      log("err", `getToken falhou: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async () => {
    setBusy(true);
    try {
      await registerNativePush();
      log("ok", "registerNativePush concluído");
      await refreshStatus();
    } catch (e) {
      log("err", `Erro: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyToken = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      log("ok", "Token copiado");
    } catch {
      log("err", "Clipboard indisponível");
    }
  };

  const sendCategory = async (
    title: string,
    body: string,
    data: Record<string, string>,
    link: string,
  ) => {
    if (!user?.authUserId) return;
    setBusy(true);
    try {
      const r = await sendPush({
        data: { user_id: user.authUserId, title, body, link, data },
      } as never) as { sent: number; error?: string };
      if (r.error) log("err", `Push erro: ${r.error}`);
      else log("ok", `✉️ "${title}" → enviados: ${r.sent}`);
    } catch (e) {
      log("err", `Falha envio: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const permColor =
    permission === "granted" ? "default"
    : permission === "denied" ? "destructive"
    : "secondary";

  if (loading || !user || user.role !== "admin") {
    return (
      <Layout>
        <div className="container py-10 text-center text-muted-foreground">Carregando…</div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container max-w-3xl py-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold">Diagnóstico de Push</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Plataforma: <code>{platform()}</code> · Nativo:{" "}
          <code>{String(Capacitor.isNativePlatform())}</code>
        </p>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4" /> Permissão & Token
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={permColor as never}>permissão: {permission}</Badge>
              <Badge variant={subscribed ? "default" : "secondary"}>
                {subscribed ? <Check className="h-3 w-3 mr-1" /> : <X className="h-3 w-3 mr-1" />}
                {subscribed === null ? "checando…" : subscribed ? "registrado no banco" : "não registrado"}
              </Badge>
              <Button size="sm" variant="ghost" onClick={refreshStatus} disabled={busy}>
                <RefreshCw className="h-3 w-3 mr-1" /> Atualizar
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={handleRequestPermission} disabled={busy}>
                <BellRing className="h-4 w-4 mr-1" /> Solicitar permissão
              </Button>
              <Button size="sm" variant="secondary" onClick={handleGetFcmToken} disabled={busy}>
                Obter token FCM
              </Button>
              <Button size="sm" variant="secondary" onClick={handleRegister} disabled={busy}>
                Registrar push (salvar no banco)
              </Button>
            </div>

            {token && (
              <div className="rounded border bg-muted/40 p-2 text-xs break-all font-mono">
                {token}
                <Button size="sm" variant="ghost" className="ml-2" onClick={handleCopyToken}>
                  <Copy className="h-3 w-3" />
                </Button>
              </div>
            )}
            {tokenReason && (
              <p className="text-xs text-destructive">Motivo: {tokenReason}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="h-4 w-4" /> Enviar push de teste pra mim
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Button
              variant="outline"
              disabled={busy || !subscribed}
              onClick={() =>
                sendCategory(
                  "🔧 Nova mensagem da oficina",
                  "Oficina Volt respondeu seu orçamento de revisão.",
                  { kind: "workshop", workshop_id: "demo" },
                  "/meu-painel/orcamentos",
                )
              }
            >
              <Wrench className="h-4 w-4 mr-2" /> Oficina/Serviço
            </Button>
            <Button
              variant="outline"
              disabled={busy || !subscribed}
              onClick={() =>
                sendCategory(
                  "💬 Mensagem no seu classificado",
                  "Alguém tem interesse no seu veículo anunciado.",
                  { kind: "listing_message", listing_id: "demo" },
                  "/mensagens",
                )
              }
            >
              <MessageSquare className="h-4 w-4 mr-2" /> Classificado (veículo)
            </Button>
            <Button
              variant="outline"
              disabled={busy || !subscribed}
              onClick={() =>
                sendCategory(
                  "⚡ Estação de recarga próxima",
                  "Há um eletroposto disponível a 1,2 km de você.",
                  { kind: "charging_station", station_id: "demo" },
                  "/mapa-recarga",
                )
              }
            >
              <BatteryCharging className="h-4 w-4 mr-2" /> Recarga
            </Button>
            <Button
              variant="outline"
              disabled={busy || !subscribed}
              onClick={() =>
                sendCategory(
                  "📢 Novidades VoltiCar",
                  "Confira as novas funcionalidades do app.",
                  { kind: "campaign" },
                  "/",
                )
              }
            >
              <Megaphone className="h-4 w-4 mr-2" /> Campanha geral
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BellOff className="h-4 w-4" /> Log ao vivo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xs font-mono space-y-1 max-h-96 overflow-auto">
              {logs.length === 0 && <p className="text-muted-foreground">Sem eventos ainda.</p>}
              {logs.map((l, i) => (
                <div
                  key={i}
                  className={
                    l.kind === "err" ? "text-destructive"
                    : l.kind === "ok" ? "text-emerald-600"
                    : l.kind === "push" ? "text-primary font-semibold"
                    : "text-muted-foreground"
                  }
                >
                  [{l.ts}] {l.msg}
                </div>
              ))}
            </div>
            {logs.length > 0 && (
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => setLogs([])}>
                Limpar log
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="border-dashed">
          <CardContent className="pt-6 text-xs text-muted-foreground space-y-1">
            <p><strong>Como testar (no aparelho com APK):</strong></p>
            <ol className="list-decimal pl-4 space-y-0.5">
              <li>Toque em <em>Solicitar permissão</em> — o Android exibe o prompt na 1ª vez.</li>
              <li>Toque em <em>Obter token FCM</em> — deve retornar uma string longa (prova que o Firebase está OK).</li>
              <li>Toque em <em>Registrar push</em> — salva o token em <code>push_subscriptions</code>.</li>
              <li>Use os botões de categoria — a notificação deve aparecer na barra do Android.</li>
              <li>Ao tocar na notificação, o app abre no <code>link</code> definido.</li>
            </ol>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
