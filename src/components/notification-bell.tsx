import { useEffect, useId, useState } from "react";
import { useLocation } from "@/components/app-router-link";
import { Bell, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { MESSAGE_NOTIFICATION_TYPES } from "@/hooks/use-message-unread-count";
import { playAlertSound } from "@/lib/audio-alert";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

const shownNotificationIds = new Set<string>();

type Notif = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  created_at: string;
};

export function NotificationBell() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const unread = notifs.filter((n) => !n.read).length;

  // Agrupa notificações de mensagem do mesmo remetente (mesma conversa/link)
  // mostrando apenas a mais recente com um contador "+N". Notificações que
  // não são do tipo mensagem aparecem normalmente, sem agrupamento.
  const displayNotifs: Array<Notif & { groupCount?: number }> = (() => {
    const out: Array<Notif & { groupCount?: number }> = [];
    const seenKey = new Map<string, number>(); // key -> index em `out`
    for (const n of notifs) {
      const isMsg = MESSAGE_NOTIFICATION_TYPES.includes(
        n.type as (typeof MESSAGE_NOTIFICATION_TYPES)[number],
      );
      const key = isMsg ? `msg:${n.link ?? n.title}` : `one:${n.id}`;
      const existingIdx = seenKey.get(key);
      if (isMsg && existingIdx !== undefined) {
        const existing = out[existingIdx];
        existing.groupCount = (existing.groupCount ?? 1) + 1;
        if (!n.read) existing.read = false;
      } else {
        seenKey.set(key, out.length);
        out.push({ ...n });
      }
    }
    return out;
  })();

  function maybeEnableWebNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (window.Notification.permission === "default") {
      Promise.resolve(window.Notification.requestPermission()).catch(() => {});
    }
  }

  function showIncomingNotification(n: Notif) {
    if (shownNotificationIds.has(n.id)) return;
    shownNotificationIds.add(n.id);
    if (shownNotificationIds.size > 80) shownNotificationIds.clear();

    toast(n.title, {
      description: n.body ?? undefined,
      action: n.link ? { label: "Abrir", onClick: () => void handleClick(n) } : undefined,
    });

    // Som para qualquer notificação recebida (não só mensagens)
    try {
      playAlertSound("beep");
    } catch {
      /* ignore */
    }

    // Vibração (mobile que suporta Vibration API; iOS Safari ignora)
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate([200, 100, 200]);
      }
    } catch {
      /* ignore */
    }

    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (window.Notification.permission !== "granted") return;

    try {
      const webNotification = new window.Notification(n.title, {
        body: n.body ?? undefined,
        icon: "/pwa-192x192.png",
        tag: n.id,
      });
      webNotification.onclick = () => {
        window.focus();
        void handleClick(n);
        webNotification.close();
      };
    } catch {
      // O aviso dentro do site acima continua funcionando mesmo se o navegador bloquear a notificação nativa.
    }
  }

  async function load() {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("user_notifications")
      .select("*")
      .eq("user_id", user.authUserId)
      .order("created_at", { ascending: false })
      .limit(20);
    setNotifs((data as Notif[]) ?? []);
    setLoading(false);
  }

  const instanceId = useId();
  useEffect(() => {
    if (!user) {
      setNotifs([]);
      return;
    }
    maybeEnableWebNotifications();
    load();
    const channelName = `notif-${user.authUserId}-${instanceId}-${Math.random().toString(36).slice(2, 8)}`;
    const ch = supabase.channel(channelName);
    ch.on(
      "postgres_changes" as never,
      {
        event: "*",
        schema: "public",
        table: "user_notifications",
        filter: `user_id=eq.${user.authUserId}`,
      },
      (payload: {
        eventType: "INSERT" | "UPDATE" | "DELETE";
        new?: Notif;
        old?: Partial<Notif>;
      }) => {
        if (payload.eventType === "INSERT" && payload.new) {
          setNotifs((prev) =>
            [payload.new!, ...prev.filter((n) => n.id !== payload.new!.id)].slice(0, 20),
          );
          showIncomingNotification(payload.new);
        } else if (payload.eventType === "UPDATE" && payload.new) {
          setNotifs((prev) => prev.map((n) => (n.id === payload.new!.id ? payload.new! : n)));
        } else if (payload.eventType === "DELETE" && payload.old?.id) {
          setNotifs((prev) => prev.filter((n) => n.id !== payload.old!.id));
        }
        const changedType = payload.new?.type ?? payload.old?.type;
        if (
          changedType &&
          MESSAGE_NOTIFICATION_TYPES.includes(
            changedType as (typeof MESSAGE_NOTIFICATION_TYPES)[number],
          )
        ) {
          queryClient.invalidateQueries({ queryKey: ["message-unread", user.authUserId] });
        }
      },
    ).subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.authUserId, queryClient]);

  useEffect(() => {
    const onNativePush = (event: Event) => {
      const detail = (event as CustomEvent<Partial<Notif>>).detail;
      if (!detail?.id || !detail.title) return;
      showIncomingNotification({
        id: detail.id,
        type: detail.type ?? "push",
        title: detail.title,
        body: detail.body ?? null,
        link: detail.link ?? null,
        read: false,
        created_at: new Date().toISOString(),
      });
    };
    window.addEventListener("volticar:native-push", onNativePush);
    return () => window.removeEventListener("volticar:native-push", onNativePush);
  });

  async function markAllRead() {
    if (!user) return;
    await supabase
      .from("user_notifications")
      .update({ read: true })
      .eq("user_id", user.authUserId)
      .eq("read", false)
      // Mensagens só são marcadas como lidas ao abrir a conversa — assim o
      // ícone de mensagem continua aceso mesmo depois de abrir o sininho.
      .not("type", "in", `(${MESSAGE_NOTIFICATION_TYPES.join(",")})`);
    setNotifs((prev) =>
      prev.map((n) =>
        MESSAGE_NOTIFICATION_TYPES.includes(n.type as (typeof MESSAGE_NOTIFICATION_TYPES)[number])
          ? n
          : { ...n, read: true },
      ),
    );
  }

  async function handleClick(n: Notif) {
    if (!n.read) {
      await supabase.from("user_notifications").update({ read: true }).eq("id", n.id);
      setNotifs((prev) => prev.map((p) => (p.id === n.id ? { ...p, read: true } : p)));
      if (
        user?.authUserId &&
        MESSAGE_NOTIFICATION_TYPES.includes(n.type as (typeof MESSAGE_NOTIFICATION_TYPES)[number])
      ) {
        queryClient.invalidateQueries({ queryKey: ["message-unread", user.authUserId] });
      }
    }
    setOpen(false);
    if (n.link) {
      const legacyWorkshopQuote = n.link.match(/^\/painel\?orcamento=(\d+)/);
      const legacyClientQuote = n.link.match(/^\/meu-painel\?orcamento=(\d+)/);
      if (legacyWorkshopQuote)
        navigate(`/meu-painel/orcamentos?recebidos=1&orcamento=${legacyWorkshopQuote[1]}`);
      else if (legacyClientQuote)
        navigate(`/meu-painel/orcamentos?orcamento=${legacyClientQuote[1]}`);
      else navigate(n.link);
    }
  }

  if (!user) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onClick={maybeEnableWebNotifications}
          className="relative text-muted-foreground hover:text-primary"
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center leading-none">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between p-3 border-b">
          <h3 className="font-semibold text-sm">Notificações</h3>
          {unread > 0 && (
            <button onClick={markAllRead} className="text-xs text-primary hover:underline">
              Marcar todas
            </button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            </div>
          ) : displayNotifs.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">Sem notificações</p>
          ) : (
            displayNotifs.map((n) => (
              <button
                key={n.id}
                onClick={() => handleClick(n)}
                className={`w-full text-left p-3 border-b last:border-0 hover:bg-muted/50 transition-colors ${!n.read ? "bg-primary/5" : ""}`}
              >
                <div className="flex items-start gap-2">
                  {!n.read && <span className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium flex items-center gap-1.5">
                      <span className="truncate">{n.title}</span>
                      {n.groupCount && n.groupCount > 1 && (
                        <span className="shrink-0 text-[10px] font-bold bg-primary/15 text-primary rounded-full px-1.5 py-0.5 leading-none">
                          +{n.groupCount - 1}
                        </span>
                      )}
                    </p>
                    {n.body && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{n.body}</p>
                    )}

                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {formatDistanceToNow(new Date(n.created_at), {
                        locale: ptBR,
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
