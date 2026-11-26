import { Link } from "@/components/app-router-link";
import { Heart, MessageCircle, User } from "lucide-react";
import { NotificationBell } from "@/components/notification-bell";
import { useAuth } from "@/hooks/use-auth";
import { useMessageUnreadCount } from "@/hooks/use-message-unread-count";

/**
 * Ações do cabeçalho do Hub: mensagens, favoritos, notificações e perfil.
 * Favoritos e sininho aparecem apenas para usuários logados.
 */
export function HubActions({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  const unread = useMessageUnreadCount();

  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : null;

  const box = compact
    ? "flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground"
    : "flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-muted-foreground hover:text-primary transition-colors";

  return (
    <div className={`flex items-center ${compact ? "gap-1" : "gap-2"} shrink-0`}>
      {user && (
        <Link href="/mensagens" aria-label="Mensagens" className={`relative ${box}`}>
          <MessageCircle className={compact ? "h-[18px] w-[18px]" : "h-5 w-5"} />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center leading-none">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>
      )}

      {user && (
        <Link href="/favoritos" aria-label="Favoritos" className={box}>
          <Heart className={compact ? "h-[18px] w-[18px]" : "h-5 w-5"} />
        </Link>
      )}

      {user && (
        <span className={box}>
          <NotificationBell />
        </span>
      )}

      <Link
        href={user ? "/meu-painel" : "/entrar"}
        aria-label={user ? "Meu painel" : "Entrar"}
        className={
          compact
            ? "flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary text-[11px] font-bold"
            : "flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-2 pl-1.5 pr-3 hover:border-primary/40 transition-colors"
        }
      >
        {compact ? (
          initials ?? <User className="h-4 w-4" />
        ) : (
          <>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary text-[11px] font-bold">
              {initials ?? <User className="h-4 w-4" />}
            </span>
            <span className="text-sm font-semibold max-w-[110px] truncate">
              {user?.name?.split(" ")[0] ?? "Entrar"}
            </span>
          </>
        )}
      </Link>
    </div>
  );
}